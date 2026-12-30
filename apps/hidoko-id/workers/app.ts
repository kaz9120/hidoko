// hidoko-id の Worker エントリ。
// /api/* と、メールや Google から戻ってくる経路は Worker で完結させ、それ以外は
// ASSETS（SPA）にフォールスルーする。
// 次の段階で /oauth/{authorize,token,register} と /.well-known/* を
// @cloudflare/workers-oauth-provider に渡す。

import { audit } from "./audit";
import { purgeExpired } from "./cleanup";
import { handleGoogleCallback, handleGoogleStart } from "./oidc/google";
import { isAllowedReturnTo } from "./return-to";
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
import { jsonError } from "./routes/helpers";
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
import type { Env } from "./types";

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
	"/api/me": { GET: handleMe },
	"/api/sessions": { GET: handleListSessions },
	"/api/sessions/revoke-others": { POST: handleRevokeOtherSessions },
	"/api/account": { PATCH: handleUpdateProfile, DELETE: handleDeleteAccount },
	"/api/account/password": { POST: handleChangePassword },
	"/api/account/email": { POST: handleRequestEmailChange },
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
	return undefined;
}

async function route(
	request: Request,
	env: Env,
	ctx: ExecutionContext,
): Promise<Response> {
	const url = new URL(request.url);
	const path = url.pathname;

	const isRead = request.method === "GET" || request.method === "HEAD";
	if (!isRead && !isSameOriginRequest(request, env)) {
		audit("cross_site_blocked", { path });
		return jsonError(403, "このサイトの画面から操作する", "cross_site");
	}

	const methods = methodsFor(path);
	if (methods) {
		const handler = Object.hasOwn(methods, request.method)
			? methods[request.method]
			: undefined;
		if (handler) return handler(request, env, ctx);
		return jsonError(405, "method not allowed", "method_not_allowed", {
			headers: { Allow: Object.keys(methods).join(", ") },
		});
	}
	if (path.startsWith("/api/")) return jsonError(404, "not found", "not_found");

	// この画面は `next` へ自動で遷移する。許可していない行き先のまま表示すると、
	// 任意のサイトへ飛ばす踏み台になる。
	if (
		path === "/oauth/return" &&
		!isAllowedReturnTo(env, url.searchParams.get("next"))
	) {
		return Response.redirect(new URL("/signin", url).href, 302);
	}

	// HTML はリクエストごとに nonce を差し込むので、304 を返させない。
	const headers = new Headers(request.headers);
	if (!path.startsWith("/assets/")) {
		headers.delete("if-none-match");
		headers.delete("if-modified-since");
	}
	return env.ASSETS.fetch(new Request(request, { headers }));
}

export default {
	async fetch(request, env, ctx): Promise<Response> {
		let res: Response;
		try {
			res = await route(request, env, ctx);
		} catch (err) {
			console.error("[hidoko-id] unhandled error", err);
			res = jsonError(500, "internal error");
		}
		return secureResponse(request, res);
	},
	async scheduled(_controller, env): Promise<void> {
		await purgeExpired(env);
	},
} satisfies ExportedHandler<Env>;
