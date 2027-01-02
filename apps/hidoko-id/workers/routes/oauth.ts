// OAuth の同意と、つないだアプリの一覧・取り消し。

import {
	AuthorizationError,
	type AuthRequest,
	CimdFetchError,
	type GrantSummary,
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
import { isAllowedReturnTo, rememberReturnTo } from "../return-to";
import { loadSession, readSessionToken, type SessionUser } from "../session";
import type { Env } from "../types";
import { requireUser } from "./account";
import { baseUrlOf, jsonError, jsonOk, readJson, str } from "./helpers";

type Outcome =
	| { kind: "redirect"; to: string }
	| { kind: "refused" }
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
			return { kind: "refused" };
		}
		if (err instanceof CimdFetchError) return { kind: "refused" };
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
		const here = url.pathname + url.search;
		signin.searchParams.set("return_to", here);
		return new Response(null, {
			status: 302,
			headers: {
				Location: signin.href,
				"Set-Cookie": rememberReturnTo(request, here),
			},
		});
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
		return jsonError(400, "invalid_authorization_request");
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
				app: oauthResources(env).get(auth.resource ?? "") ?? "",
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
		return jsonError(409, "account_changed");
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
			return jsonError(400, "consent_expired");
		}
		throw err;
	}
}

/**
 * 一覧で 1 行にまとめる単位。許可はログインした端末の数だけあるが、利用者から見れば
 * 1 つのアプリなので分けない。
 */
function connectionKey(env: Env, grant: GrantSummary): string {
	const app = oauthResources(env).get(String(grant.resource)) ?? "";
	return JSON.stringify([grant.clientId, app]);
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
	// 新しい順に並べ、同じアプリは最後の許可で代表させる。
	const latest = new Map<string, GrantSummary>();
	const scopes = new Map<string, Set<string>>();
	for (const grant of grants.sort((a, b) => b.createdAt - a.createdAt)) {
		const key = connectionKey(env, grant);
		if (!latest.has(key)) latest.set(key, grant);
		scopes.set(key, new Set([...(scopes.get(key) ?? []), ...grant.scope]));
	}
	return jsonOk({
		connections: [...latest].map(([key, grant]) => {
			const { clientName, clientDomain } = grant.metadata as GrantMetadata;
			return {
				id: grant.id,
				clientName,
				clientDomain,
				app: resources.get(String(grant.resource)) ?? "",
				scopes: [...(scopes.get(key) ?? [])],
				createdAt: grant.createdAt * 1000,
			};
		}),
	});
}

/** POST /api/connections/:id/revoke — 1 つのアプリの接続を、すべての端末の分まとめて取り消す。 */
export async function handleRevokeConnection(
	request: Request,
	env: Env,
	grantId: string,
): Promise<Response> {
	const guard = await requireUser(request, env);
	if (guard instanceof Response) return guard;
	const issuer = baseUrlOf(env, request);
	const userId = guard.user.id;
	// 本人の許可だけを引くので、他人の分には届かない。
	const grants = await listGrants(env, issuer, userId);
	const chosen = grants.find((grant) => grant.id === grantId);
	if (!chosen) return jsonError(404, "not_found");
	const key = connectionKey(env, chosen);
	const same = grants.filter((grant) => connectionKey(env, grant) === key);
	const oauth = oauthServer(env, issuer).getOAuthApi(env);
	await Promise.all(same.map((grant) => oauth.revokeGrant(grant.id, userId)));
	audit("oauth_revoked", { userId, count: same.length });
	return jsonOk({});
}

function cookiesOnly(from: Headers): Headers {
	const headers = new Headers();
	for (const cookie of from.getSetCookie()) {
		headers.append("Set-Cookie", cookie);
	}
	return headers;
}
