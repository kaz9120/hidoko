// スライドを配る部分で同じ、応答の作り方。

import type { Env } from "../types";

export const IMMUTABLE = "public, max-age=31536000, immutable";
/** 作り直したあと、古いものが長く残らないようにする */
export const SHORT = "public, max-age=300";
export const HTML = "text/html; charset=utf-8";

export const respond = (
	body: BodyInit | null,
	type: string,
	cache: string,
	extra: Record<string, string> = {},
) =>
	new Response(body, {
		headers: {
			"Content-Type": type,
			"Cache-Control": cache,
			"X-Content-Type-Options": "nosniff",
			"Referrer-Policy": "strict-origin-when-cross-origin",
			...extra,
		},
	});

export const redirect = (to: string, cache = SHORT) =>
	new Response(null, {
		status: 302,
		headers: { Location: to, "Cache-Control": cache },
	});

export const isRead = (request: Request) =>
	request.method === "GET" || request.method === "HEAD";

export const isJapanese = (request: Request) =>
	/^ja\b/i.test(request.headers.get("accept-language") ?? "");

export const readOnly = () =>
	new Response(null, { status: 405, headers: { Allow: "GET, HEAD" } });

/** ページの番号。1 から */
export const pageNumber = (text: string | undefined) =>
	text && /^[1-9]\d{0,3}$/.test(text) ? Number(text) : null;

/** R2 に置いてあるもの。なければ null */
export async function stored(
	env: Env,
	request: Request,
	key: string,
	cache: string,
	extra: Record<string, string> = {},
): Promise<Response | null> {
	const object = await env.FILES.get(key, { onlyIf: request.headers });
	if (!object) return null;
	const headers = {
		ETag: object.httpEtag,
		...(object.httpMetadata?.contentType === "image/svg+xml"
			? {
					// SVG は単独で開くとスクリプトを動かせるので、閉じ込めておく
					"Content-Security-Policy": INERT,
				}
			: {}),
		...extra,
	};
	const type = object.httpMetadata?.contentType ?? "application/octet-stream";
	if (!("body" in object)) {
		const res = respond(null, type, cache, headers);
		return new Response(null, { status: 304, headers: res.headers });
	}
	return respond(object.body, type, cache, headers);
}

/** 中身を、このサイトの一部として動かさない */
export const INERT = "default-src 'none'; style-src 'unsafe-inline'; sandbox";

/** 枠の外側のページに付けるもの */
export const outerHeaders = (env: Env) => ({
	"Content-Security-Policy": [
		"default-src 'none'",
		`script-src ${env.PUBLIC_ORIGIN}/_stage/frame.js`,
		"style-src 'unsafe-inline'",
		"img-src data:",
		"connect-src 'self'",
		// 枠の中には、閉じ込めた作品（deck-site.ts）だけを映す
		`frame-src ${env.PUBLIC_ORIGIN}/_deck/`,
		"base-uri 'none'",
		"form-action 'none'",
		"frame-ancestors 'none'",
	].join("; "),
	// 作品のコードが開いた窓を、あとから偽のページに差し替えさせない
	"Cross-Origin-Opener-Policy": "same-origin",
});

/** 動かす部品（stage/ をまとめたもの） */
export async function stagePart(
	env: Env,
	request: Request,
	name: string,
): Promise<Response | null> {
	if (!/^(player\.(js|css)|frame\.js)$/.test(name)) return null;
	const url = new URL(request.url);
	const res = await env.ASSETS.fetch(new URL(`/_stage/${name}`, url));
	if (!res.ok) return null;
	return respond(
		res.body,
		name.endsWith(".js")
			? "text/javascript; charset=utf-8"
			: "text/css; charset=utf-8",
		url.searchParams.get("v") === env.CF_VERSION_METADATA.id
			? IMMUTABLE
			: "no-store",
	);
}
