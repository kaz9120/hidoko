// hidoko-id の Worker エントリ。
// /api/* と、メールや Google から戻ってくる経路は Worker で完結させ、それ以外は
// ASSETS（SPA）にフォールスルーする。
// OAuth のトークンの発行と /.well-known/* は @cloudflare/workers-oauth-provider に渡す。

import { audit } from "./audit";
import {
	AVATAR_PATH,
	handleDeleteAvatar,
	handleGetAvatar,
	handlePutAvatar,
} from "./avatar";
import { purgeExpired } from "./cleanup";
import { AUTHORIZE_PATH, oauthServer, TOKEN_PATH } from "./oauth/server";
import { handleGoogleCallback, handleGoogleStart } from "./oidc/google";
import { needsMe, pageAsset, pageRedirect, withInitialMe } from "./pages";
import { allowTokenClient } from "./rate-limit";
import {
	handleChangePassword,
	handleDeleteAccount,
	handleListSessions,
	handleMe,
	handleRequestEmailChange,
	handleRevokeOtherSessions,
	handleRevokeSession,
	handleUpdateProfile,
} from "./routes/account";
import { baseUrlOf, jsonError, jsonOk } from "./routes/helpers";
import {
	handleAuthorize,
	handleBeginConsent,
	handleDecideConsent,
	handleListConnections,
	handleRevokeConnection,
} from "./routes/oauth";
import {
	handleDeletePasskey,
	handleListPasskeys,
	handlePasskeyRegisterOptions,
	handlePasskeyRegisterVerify,
	handlePasskeySigninOptions,
	handlePasskeySigninVerify,
} from "./routes/passkeys";
import { handleResetConfirm, handleResetRequest } from "./routes/reset";
import { handleSignin } from "./routes/signin";
import { handleSignout } from "./routes/signout";
import { handleSignup } from "./routes/signup";
import {
	handleVerify,
	handleVerifyConfirm,
	handleVerifyResend,
} from "./routes/verify";
import { handleVerifyEmailChange } from "./routes/verify-email-change";
import { isSameOriginRequest, secureResponse } from "./security";
import { turnstileSiteKey } from "./turnstile";
import type { Env } from "./types";

export { Identity } from "./oauth/identity";

type Handler = (
	request: Request,
	env: Env,
	ctx: ExecutionContext,
) => Promise<Response>;

const ROUTES: Record<string, Record<string, Handler>> = {
	"/api/signup": { POST: handleSignup },
	"/api/signin": { POST: handleSignin },
	"/api/signout": { POST: handleSignout },
	"/api/reset/request": { POST: handleResetRequest },
	"/api/reset/confirm": { POST: handleResetConfirm },
	"/api/verify/confirm": { POST: handleVerifyConfirm },
	"/api/verify/resend": { POST: handleVerifyResend },
	"/api/config": {
		GET: async (_request, env) =>
			jsonOk({ turnstileSiteKey: turnstileSiteKey(env) }),
	},
	"/api/me": { GET: handleMe },
	"/api/sessions": { GET: handleListSessions },
	"/api/sessions/revoke-others": { POST: handleRevokeOtherSessions },
	"/api/account": { PATCH: handleUpdateProfile, DELETE: handleDeleteAccount },
	"/api/account/avatar": { PUT: handlePutAvatar, DELETE: handleDeleteAvatar },
	"/api/account/password": { POST: handleChangePassword },
	"/api/account/email": { POST: handleRequestEmailChange },
	"/api/passkeys": { GET: handleListPasskeys },
	"/api/passkeys/register/options": { POST: handlePasskeyRegisterOptions },
	"/api/passkeys/register/verify": { POST: handlePasskeyRegisterVerify },
	"/api/passkeys/signin/options": { POST: handlePasskeySigninOptions },
	"/api/passkeys/signin/verify": { POST: handlePasskeySigninVerify },
	"/api/connections": { GET: handleListConnections },
	"/api/oauth/consent": { POST: handleBeginConsent },
	"/api/oauth/consent/decide": { POST: handleDecideConsent },
	"/verify": { GET: handleVerify },
	"/verify-email-change": { GET: handleVerifyEmailChange },
	"/oauth/start/google": { GET: handleGoogleStart },
	"/oauth/callback/google": { GET: handleGoogleCallback },
};

function methodsFor(path: string): Record<string, Handler> | undefined {
	if (Object.hasOwn(ROUTES, path)) return ROUTES[path];
	const sessionId = path.match(/^\/api\/sessions\/([^/]+)\/revoke$/)?.[1];
	if (sessionId) {
		return { POST: (req, env) => handleRevokeSession(req, env, sessionId) };
	}
	const grantId = path.match(/^\/api\/connections\/([^/]+)\/revoke$/)?.[1];
	if (grantId) {
		return { POST: (req, env) => handleRevokeConnection(req, env, grantId) };
	}
	if (path.startsWith(AVATAR_PATH)) {
		const id = path.slice(AVATAR_PATH.length);
		return { GET: (_req, env) => handleGetAvatar(env, id) };
	}
	const passkeyId = path.match(/^\/api\/passkeys\/([\w-]+)$/)?.[1];
	if (passkeyId) {
		return {
			DELETE: (req, env, ctx) => handleDeletePasskey(req, env, ctx, passkeyId),
		};
	}
	return undefined;
}

async function route(
	request: Request,
	env: Env,
	ctx: ExecutionContext,
): Promise<Response> {
	const url = new URL(request.url);
	const path = url.pathname;

	// クライアントのサーバーや他サイトの画面から呼ばれる経路。cookie を使わず、PKCE と
	// トークンで守られているので、同一オリジンの検査の前に通す。
	if (path === TOKEN_PATH || path.startsWith("/.well-known/")) {
		if (path === TOKEN_PATH && !(await allowTokenClient(env, request))) {
			return Response.json(
				{ error: "temporarily_unavailable" },
				{ status: 429, headers: { "Retry-After": "60" } },
			);
		}
		const issuer = baseUrlOf(env, request);
		return oauthServer(env, issuer).fetch(request, env, ctx);
	}

	const isRead = request.method === "GET" || request.method === "HEAD";
	if (!isRead && !isSameOriginRequest(request, env)) {
		audit("cross_site_blocked", { path });
		return jsonError(403, "cross_site");
	}

	const methods = methodsFor(path);
	if (methods) {
		const handler = Object.hasOwn(methods, request.method)
			? methods[request.method]
			: undefined;
		if (handler) return handler(request, env, ctx);
		return jsonError(405, "method_not_allowed", {
			headers: { Allow: Object.keys(methods).join(", ") },
		});
	}
	if (path.startsWith("/api/")) return jsonError(404, "not_found");

	if (path === AUTHORIZE_PATH && isRead) {
		const res = await handleAuthorize(request, env);
		if (res) return res;
	}

	if (path.startsWith("/assets/")) return env.ASSETS.fetch(request);

	// JavaScript が動く前にフォームを送られたら、画面を開き直す。
	if (!isRead) return Response.redirect(url.href, 303);

	const to = pageRedirect(request);
	if (to) return Response.redirect(new URL(to, url).href, 302);

	// HTML はリクエストごとに nonce を差し込むので、304 を返させない。
	const headers = new Headers(request.headers);
	headers.delete("if-none-match");
	headers.delete("if-modified-since");
	const me = needsMe(request) ? handleMe(request, env) : null;
	// HTML を読む間に失敗しても、扱いは withInitialMe に任せる。
	me?.catch(() => {});
	const page = await env.ASSETS.fetch(
		new Request(new URL(pageAsset(request), url), {
			method: request.method,
			headers,
		}),
	);
	return me ? withInitialMe(page, me) : page;
}

export default {
	async fetch(request, env, ctx): Promise<Response> {
		let res: Response;
		try {
			res = await route(request, env, ctx);
		} catch (err) {
			console.error("[hidoko-id] unhandled error", err);
			res = jsonError(500, "internal_error");
		}
		return secureResponse(request, env, res);
	},
	async scheduled(_controller, env): Promise<void> {
		await purgeExpired(env);
	},
} satisfies ExportedHandler<Env>;
