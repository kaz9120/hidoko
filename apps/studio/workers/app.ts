// studio.y-kaz.com の Worker。画面と API と MCP を受け持つ。
// slides.y-kaz.com も同じ Worker に届くので、最初にサイトで分ける。

import {
	authenticate,
	CLIENT_DOCUMENT,
	isSameOrigin,
	loginRoutes,
} from "login";
import { getCopy } from "../app/copy";
import { api, bytesOf } from "./api";
import { isMcpPath, mcpServer } from "./mcp";
import { cleanUp, MAX_ASSET, receiveUpload, Store, StoreError } from "./store";
import { deckSite } from "./talks/deck-site";
import { isRead, stagePart } from "./talks/http";
import { playTalk } from "./talks/play";
import { shareById, shareUrl } from "./talks/share";
import { sharedTalk } from "./talks/shared";
import { slidesSite } from "./talks/site";
import type { Env } from "./types";

export { LoginSession } from "login";
export { Sharing } from "./talks/embed";
export { ReleaseFiles } from "./talks/share";
export { Viewing } from "./viewing";

const LOGIN = loginRoutes({
	clientName: getCopy("en").site.name,
	returnPath: () => "/",
});

const error = (status: number, code: string) =>
	Response.json({ error: code }, { status });

/** slides.y-kaz.com への要求か。手元では、パスで分けている */
const isSlides = (env: Env, url: URL) => {
	const { host, pathname } = new URL(env.SLIDES_ORIGIN);
	return (
		url.host === host &&
		url.pathname.startsWith(`${pathname.replace(/\/$/, "")}/`)
	);
};

/** /s/<id>/。ログインは要らない */
async function shared(
	request: Request,
	env: Env,
	pathname: string,
): Promise<Response> {
	const [, , id = "", ...rest] = pathname.split("/");
	const share = id ? await shareById(env, id) : null;
	const res =
		share && rest.length > 0
			? await sharedTalk(request, env, share, rest.join("/"))
			: share && Response.redirect(shareUrl(env, share.id), 302);
	return res ?? missing(request, env);
}

/** ないページ。画面が、見つからないことを伝える */
async function missing(request: Request, env: Env): Promise<Response> {
	const page = await screen(request, env);
	return new Response(page.body, { status: 404, headers: page.headers });
}

/** 画面の HTML。作品のページは、開いてから中身を取りに行く */
async function screen(request: Request, env: Env): Promise<Response> {
	const url = new URL(request.url);
	const res = await env.ASSETS.fetch(request);
	const page =
		res.status === 404 && !/\.\w+$/.test(url.pathname)
			? await env.ASSETS.fetch(new URL("/", url))
			: res;
	const headers = new Headers(page.headers);
	headers.set("X-Content-Type-Options", "nosniff");
	headers.set("X-Frame-Options", "DENY");
	headers.set("Cross-Origin-Opener-Policy", "same-origin");
	// 書きかけのスライドを映す枠から、ほかのサイトへ移動させない
	headers.set(
		"Content-Security-Policy",
		`frame-src ${env.PUBLIC_ORIGIN}/_deck/; object-src 'none'; base-uri 'none'`,
	);
	headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
	return new Response(page.body, { status: page.status, headers });
}

async function allow(env: Env, request: Request): Promise<boolean> {
	try {
		const key = request.headers.get("cf-connecting-ip") ?? "unknown";
		return (await env.RL_CLIENT.limit({ key })).success;
	} catch (err) {
		// 制限の仕組みが落ちても、使えなくはしない
		console.error("[studio] rate limiter failed", err);
		return true;
	}
}

/** 作品の API。ログインしていて、使うことを許された人だけ */
async function memberApi(request: Request, env: Env): Promise<Response> {
	const auth = await authenticate(request, env);
	if (!auth) return error(401, "signed_out");
	const store = new Store(env, auth.account.id);
	const res = (await store.plan())
		? await api(request, env, store)
		: error(403, "not_a_member");
	res.headers.set("Set-Cookie", auth.headers["Set-Cookie"]);
	return res;
}

/** PUT /upload/<token> — cookie を見ず、1 回だけ使える URL で受け取る */
async function upload(request: Request, env: Env): Promise<Response> {
	const token = new URL(request.url).pathname.slice("/upload/".length);
	try {
		const file = await receiveUpload(env, token, () =>
			bytesOf(request, MAX_ASSET),
		);
		return file
			? Response.json({ path: file.path, size: file.size })
			: error(404, "expired_or_used");
	} catch (err) {
		if (err instanceof StoreError) return error(400, err.message);
		throw err;
	}
}

async function route(
	request: Request,
	env: Env,
	ctx: ExecutionContext,
): Promise<Response> {
	const url = new URL(request.url);
	if (isSlides(env, url)) return slidesSite(request, env);

	const { pathname } = url;
	if (pathname.startsWith("/_deck/")) {
		return deckSite(request, env, pathname.slice(7));
	}
	if (pathname.startsWith("/p/")) {
		return (
			(await playTalk(request, env, pathname.slice(3))) ?? missing(request, env)
		);
	}
	if (pathname.startsWith("/s/")) return shared(request, env, pathname);
	if (pathname.startsWith("/_stage/") && isRead(request)) {
		const part = await stagePart(env, request, pathname.slice(8));
		if (part) return part;
	}
	const key = `${request.method} ${pathname}`;
	const login = Object.hasOwn(LOGIN, key)
		? LOGIN[key as keyof typeof LOGIN]
		: undefined;
	const isMcp = isMcpPath(pathname);
	const isUpload = request.method === "PUT" && pathname.startsWith("/upload/");
	if (!login && !isMcp && !isUpload && !pathname.startsWith("/api/")) {
		return screen(request, env);
	}
	// MCP と画像の受け取りは cookie を見ないので、ほかのサイトから呼ばれてもよい
	if (
		!isMcp &&
		!isUpload &&
		request.method !== "GET" &&
		!isSameOrigin(request, env)
	) {
		return error(403, "cross_site");
	}
	if (!(await allow(env, request))) return error(429, "rate_limited");

	const handled = login
		? await login(request, env)
		: isMcp
			? await mcpServer(env).fetch(request, env, ctx)
			: isUpload
				? await upload(request, env)
				: await memberApi(request, env);
	const res = new Response(handled.body, handled);
	res.headers.set(
		"Cache-Control",
		key === CLIENT_DOCUMENT && res.ok ? "public, max-age=3600" : "no-store",
	);
	res.headers.set("X-Content-Type-Options", "nosniff");
	return res;
}

export default {
	async fetch(request, env, ctx) {
		try {
			return await route(request, env, ctx);
		} catch (err) {
			console.error("[studio] unhandled error", err);
			return error(500, "internal_error");
		}
	},
	async scheduled(_, env, ctx) {
		ctx.waitUntil(cleanUp(env));
	},
} satisfies ExportedHandler<Env>;
