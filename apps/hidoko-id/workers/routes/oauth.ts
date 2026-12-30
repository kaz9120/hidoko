// OAuth の同意と、つないだアプリの一覧・取り消し。

import {
	AuthorizationError,
	type AuthRequest,
	CimdFetchError,
	type OAuthHelpers,
} from "@cloudflare/workers-oauth-provider";
import { audit } from "../audit";
import {
	AUTHORIZE_PATH,
	type GrantMetadata,
	type GrantProps,
	listGrants,
	oauthResources,
	oauthServer,
	SCOPES,
} from "../oauth/server";
import { allowClient, tooManyRequests } from "../rate-limit";
import { isAllowedReturnTo } from "../return-to";
import { loadSession, readSessionToken, type SessionUser } from "../session";
import type { Env } from "../types";
import { requireUser } from "./account";
import { baseUrlOf, jsonError, jsonOk, readJson, str } from "./helpers";

type Outcome =
	| { kind: "redirect"; to: string }
	| { kind: "refused"; message: string }
	| { kind: "consent"; auth: AuthRequest };

/**
 * 認可リクエストを確かめ、次にすることを決める。戻り先を確かめられなかったときは、
 * クライアントへ戻さずにこちらの画面でエラーを見せる。
 */
async function evaluate(
	env: Env,
	request: Request,
	search: string,
	user: SessionUser,
): Promise<Outcome> {
	const issuer = baseUrlOf(env, request);
	const oauth = oauthServer(env, issuer).getOAuthApi(env);
	let auth: AuthRequest;
	try {
		auth = await oauth.parseAuthRequest(
			new Request(`${issuer}${AUTHORIZE_PATH}?${search}`),
		);
	} catch (err) {
		if (err instanceof AuthorizationError) {
			if (err.redirectTo) return { kind: "redirect", to: err.redirectTo };
			return { kind: "refused", message: "接続の依頼が正しくない" };
		}
		if (err instanceof CimdFetchError) {
			return { kind: "refused", message: "接続元のアプリを確認できなかった" };
		}
		throw err;
	}
	auth = { ...auth, scope: auth.scope.filter((s) => SCOPES.includes(s)) };
	if (!isFirstParty(env, auth)) return { kind: "consent", auth };
	return { kind: "redirect", to: await authorize(oauth, auth, user) };
}

/**
 * 作者自身のアプリか。クライアントの文書と戻り先の両方が、許可リストにある同じ
 * オリジンのときだけ認める。
 */
function isFirstParty(env: Env, auth: AuthRequest): boolean {
	return (
		isAllowedReturnTo(env, auth.clientId) &&
		new URL(auth.clientId).origin === new URL(auth.redirectUri).origin
	);
}

async function authorize(
	oauth: OAuthHelpers,
	auth: AuthRequest,
	user: SessionUser,
): Promise<string> {
	const { clientName, clientDomain } = await oauth.describeConsent(auth);
	const { redirectTo } = await oauth.completeAuthorization({
		request: auth,
		userId: user.id,
		scope: auth.scope,
		metadata: {
			clientName,
			clientDomain: clientDomain ?? null,
		} satisfies GrantMetadata,
		props: { userId: user.id } satisfies GrantProps,
		// 同じアプリに 2 台目の端末からログインしても、1 台目を切らない。
		revokeExistingGrants: false,
	});
	audit("oauth_authorized", {
		userId: user.id,
		clientId: auth.clientId,
		resource: auth.resource ?? "",
	});
	return redirectTo;
}

/**
 * GET /oauth/authorize
 * サインインしていなければ先にサインインへ送り、作者自身のアプリならそのまま返す。
 * それ以外は undefined を返し、同意画面を表示させる。
 */
export async function handleAuthorize(
	request: Request,
	env: Env,
): Promise<Response | undefined> {
	const url = new URL(request.url);
	const user = await loadSession(env, readSessionToken(request));
	if (!user) {
		const signin = new URL("/signin", url);
		signin.searchParams.set("return_to", url.pathname + url.search);
		return Response.redirect(signin.href, 302);
	}
	if (!(await allowClient(env, request))) return tooManyRequests();
	const outcome = await evaluate(env, request, url.search.slice(1), user);
	return outcome.kind === "redirect"
		? Response.redirect(outcome.to, 302)
		: undefined;
}

/** POST /api/oauth/consent — 同意画面に出す内容と、1 回だけ使える引換券を返す。 */
export async function handleBeginConsent(
	request: Request,
	env: Env,
): Promise<Response> {
	const guard = await requireUser(request, env);
	if (guard instanceof Response) return guard;
	if (!(await allowClient(env, request))) return tooManyRequests();
	const body = await readJson<{ query: string }>(request);
	const { user } = guard;

	const outcome = await evaluate(env, request, str(body?.query), user);
	if (outcome.kind === "redirect") return jsonOk({ redirectTo: outcome.to });
	if (outcome.kind === "refused") {
		return jsonError(400, outcome.message, "invalid_authorization_request");
	}

	const { auth } = outcome;
	const oauth = oauthServer(env, baseUrlOf(env, request)).getOAuthApi(env);
	const details = await oauth.describeConsent(auth);
	const { handle, headers } = await oauth.beginConsent(auth);
	return jsonOk(
		{
			consent: {
				handle,
				clientName: details.clientName,
				clientDomain: details.clientDomain ?? null,
				redirectHost: details.redirectHost,
				redirectIsLoopback: details.redirectIsLoopback,
				scopes: details.scope,
				appName: oauthResources(env).get(auth.resource ?? "") ?? "",
				account: { id: user.id, email: user.email },
			},
		},
		{ headers: cookiesOnly(headers) },
	);
}

interface DecisionBody {
	handle: string;
	accountId: string;
	approve: boolean;
}

/** POST /api/oauth/consent/decide — 許可か拒否を決め、クライアントへの戻り先を返す。 */
export async function handleDecideConsent(
	request: Request,
	env: Env,
): Promise<Response> {
	const guard = await requireUser(request, env);
	if (guard instanceof Response) return guard;
	const { user } = guard;
	const body = await readJson<DecisionBody>(request);
	const handle = str(body?.handle);
	const oauth = oauthServer(env, baseUrlOf(env, request)).getOAuthApi(env);

	// 画面を開いたあとに別のタブでアカウントを切り替えていたら、見せた相手と違う。
	if (body?.accountId !== user.id) {
		return jsonError(
			409,
			"サインイン中のアカウントが変わった。接続をやり直す",
			"account_changed",
		);
	}
	try {
		if (body.approve !== true) {
			const denied = await oauth.denyConsent(request, handle);
			audit("oauth_denied", { userId: user.id });
			return jsonOk(
				{ redirectTo: denied.headers.get("location") ?? "/" },
				{ headers: cookiesOnly(denied.headers) },
			);
		}
		const approved = await oauth.approveConsent(request, handle);
		return jsonOk(
			{ redirectTo: await authorize(oauth, approved.request, user) },
			{ headers: cookiesOnly(approved.headers) },
		);
	} catch (err) {
		if (err instanceof AuthorizationError || err instanceof CimdFetchError) {
			return jsonError(
				400,
				"この画面の有効期限が切れた。接続をやり直す",
				"consent_expired",
			);
		}
		throw err;
	}
}

/** GET /api/connections — アカウントにつないだアプリの一覧。 */
export async function handleListConnections(
	request: Request,
	env: Env,
): Promise<Response> {
	const guard = await requireUser(request, env);
	if (guard instanceof Response) return guard;
	const resources = oauthResources(env);
	const grants = await listGrants(env, baseUrlOf(env, request), guard.user.id);
	return jsonOk({
		connections: grants
			.sort((a, b) => b.createdAt - a.createdAt)
			.map((grant) => {
				const { clientName, clientDomain } = grant.metadata as GrantMetadata;
				return {
					id: grant.id,
					clientName,
					clientDomain,
					appName: resources.get(String(grant.resource)) ?? "",
					scopes: grant.scope,
					createdAt: grant.createdAt * 1000,
				};
			}),
	});
}

/** POST /api/connections/:id/revoke — 1 つの接続を取り消す。 */
export async function handleRevokeConnection(
	request: Request,
	env: Env,
	grantId: string,
): Promise<Response> {
	const guard = await requireUser(request, env);
	if (guard instanceof Response) return guard;
	// 許可は利用者の ID と組で保存されているので、他人の分には届かない。
	await oauthServer(env, baseUrlOf(env, request))
		.getOAuthApi(env)
		.revokeGrant(grantId, guard.user.id);
	audit("oauth_revoked", { userId: guard.user.id, count: 1 });
	return jsonOk({});
}

function cookiesOnly(from: Headers): Headers {
	const headers = new Headers();
	for (const cookie of from.getSetCookie()) {
		headers.append("Set-Cookie", cookie);
	}
	return headers;
}
