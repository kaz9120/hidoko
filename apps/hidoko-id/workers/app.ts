// hidoko-id の Worker エントリ。
// /api/* と、メールや Google から戻ってくる経路は Worker で完結させ、それ以外は
// ASSETS（SPA）にフォールスルーする。
// OAuth のトークンの発行と /.well-known/* は @cloudflare/workers-oauth-provider に渡す。

import { audit } from "./audit";
import { purgeExpired } from "./cleanup";
import { AUTHORIZE_PATH, oauthServer, TOKEN_PATH } from "./oauth/server";
import { needsMe, pageAsset, pageRedirect, withInitialMe } from "./pages";
import { allowTokenClient } from "./rate-limit";
import { forgetReturnTo } from "./return-to";
import { methodsFor } from "./routes";
import { handleMe } from "./routes/account";
import { baseUrlOf, jsonError } from "./routes/helpers";
import { handleAuthorize } from "./routes/oauth";
import { isSameOriginRequest, secureResponse } from "./security";
import type { Env } from "./types";

export { Identity } from "./oauth/identity";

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
	if (to) {
		const headers = new Headers({ Location: new URL(to, url).href });
		// トップから入り直した人を、途中でやめたアプリのログインへ送らない。
		if (path === "/") headers.set("Set-Cookie", forgetReturnTo(request));
		return new Response(null, { status: 302, headers });
	}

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
