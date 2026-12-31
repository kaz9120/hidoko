// slides.y-kaz.com。作品のコードを動かすのはここだけで、cookie も API も持たない。

import type { StageConfig } from "../../stage/config";
import type { Env } from "../types";
import { deckScript } from "./compile";
import { deckPage, indexPage, notFoundPage, sitemap } from "./pages";
import { assetUrl, deckFiles, type Release, releaseKey } from "./release";

const IMMUTABLE = "public, max-age=31536000, immutable";
// 公開し直したあと、古いものが長く残らないようにする
const SHORT = "public, max-age=300";

const HTML = "text/html; charset=utf-8";

/** 作品のコードを、読み込んでよいもの以外と通信させず、アプリの画面のほかには埋め込ませない */
const deckPolicy = (env: Env) =>
	[
		"default-src 'none'",
		"script-src 'self'",
		"style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
		"font-src https://fonts.gstatic.com data:",
		"img-src 'self' data: blob:",
		"media-src 'self'",
		"connect-src 'self'",
		"base-uri 'none'",
		"form-action 'none'",
		`frame-ancestors 'self' ${env.PUBLIC_ORIGIN}`,
	].join("; ");

const respond = (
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

async function stored(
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
					"Content-Security-Policy":
						"default-src 'none'; style-src 'unsafe-inline'; sandbox",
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

export async function slidesSite(
	request: Request,
	env: Env,
): Promise<Response> {
	const url = new URL(request.url);
	const origin = env.SLIDES_ORIGIN;
	const base = new URL(origin).pathname.replace(/\/$/, "");
	const path = url.pathname.slice(base.length);
	const notFound = () =>
		new Response(notFoundPage(origin), {
			status: 404,
			headers: { "Content-Type": HTML, "Cache-Control": "no-store" },
		});
	if (request.method !== "GET" && request.method !== "HEAD") {
		return new Response(null, { status: 405, headers: { Allow: "GET, HEAD" } });
	}
	const parts = path.split("/").slice(1);
	const [first = "", second = "", third] = parts;
	const stage = (file: string) =>
		`${origin}/_stage/${file}?v=${env.CF_VERSION_METADATA.id}`;
	const page = (options: Parameters<typeof deckPage>[0], cache: string) =>
		respond(deckPage(options), HTML, cache, {
			"Content-Security-Policy": deckPolicy(env),
		});

	if (path === "/" || path === "/sitemap.xml") {
		const { results } = await env.DB.prepare(
			"SELECT * FROM releases WHERE listed = 1 ORDER BY date DESC, published_at DESC",
		).all<Release>();
		return path === "/"
			? respond(indexPage(origin, results), HTML, SHORT)
			: respond(sitemap(origin, results), "application/xml", SHORT);
	}
	if (path === "/robots.txt") {
		return respond(
			`User-agent: *\nAllow: /\n\nSitemap: ${origin}/sitemap.xml\n`,
			"text/plain",
			SHORT,
		);
	}
	if (first === "_a" && second && parts.length === 2) {
		return (
			(await stored(env, request, `a/${second}`, IMMUTABLE, {
				// 記事の画面からも読む
				"Cross-Origin-Resource-Policy": "cross-origin",
				"Access-Control-Allow-Origin": env.PUBLIC_ORIGIN,
			})) ?? notFound()
		);
	}
	if (first === "_stage" && /^player\.(js|css)$/.test(second)) {
		const res = await env.ASSETS.fetch(new URL(`/_stage/${second}`, url));
		if (!res.ok) return notFound();
		return respond(
			res.body,
			second.endsWith(".js")
				? "text/javascript; charset=utf-8"
				: "text/css; charset=utf-8",
			url.searchParams.get("v") === env.CF_VERSION_METADATA.id
				? IMMUTABLE
				: "no-store",
		);
	}
	// 書きかけのスライド。URL を知っている人だけが開ける
	if (first === "p" && second) {
		const work = await env.DB.prepare(
			"SELECT id, date FROM works WHERE preview_key = ? AND kind = 'talk'",
		)
			.bind(second)
			.first<{ id: string; date: string | null }>();
		if (!work) return notFound();
		if (third === "deck.js") {
			const files = await deckFiles(env, work.id);
			return respond(
				deckScript(files, work.date, assetUrl(env)),
				"text/javascript; charset=utf-8",
				"no-store",
			);
		}
		if (third !== "" || parts.length !== 3) return notFound();
		return page(
			{
				config: { view: "present" },
				deckUrl: `${origin}/p/${second}/deck.js`,
				stage,
			},
			"no-store",
		);
	}
	return (await released(request, env, parts, page, stage)) ?? notFound();
}

async function released(
	request: Request,
	env: Env,
	parts: string[],
	page: (o: Parameters<typeof deckPage>[0], cache: string) => Response,
	stage: (file: string) => string,
): Promise<Response | null> {
	const [slug = "", second, third] = parts;
	const release = await env.DB.prepare("SELECT * FROM releases WHERE slug = ?")
		.bind(slug)
		.first<Release>();
	if (!release) return null;
	const root = `${env.SLIDES_ORIGIN}/${slug}/`;
	const redirect = (to: string) =>
		new Response(null, {
			status: 302,
			headers: { Location: to, "Cache-Control": SHORT },
		});
	if (second === undefined) return redirect(root);
	const file = (name: string) =>
		stored(env, request, `${releaseKey(release)}/${name}`, SHORT);

	if (parts.length === 2) {
		if (second === "deck.js") return file("deck.js");
		if (second === "og.png") return file("1.png");
		if (second === "talk.md") return file("talk.md");
		if (second === `${slug}.pdf`) return file("slides.pdf");
	}
	const number = /^[1-9]\d{0,3}$/.test(second) ? Number(second) : null;
	if (number && parts.length === 2) return redirect(`${root}${number}/`);
	if (number && third === "og.png" && parts.length === 3) {
		return file(`${number}.png`);
	}
	const isRoot = second === "" && parts.length === 2;
	if (!isRoot && !(number && third === "" && parts.length === 3)) return null;
	if (number && release.pages && number > release.pages) return redirect(root);

	const config: StageConfig = {
		view: "public",
		root: new URL(root).pathname,
		...(number ? { page: number } : {}),
		...(release.pages
			? { text: `${root}talk.md`, pdf: `${root}${slug}.pdf` }
			: {}),
	};
	const here = number ? `${root}${number}/` : root;
	return page(
		{
			config,
			deckUrl: `${root}deck.js?v=${release.version}`,
			stage,
			meta: {
				title:
					number && release.pages
						? `${release.title} (${number} / ${release.pages})`
						: release.title,
				description: release.description,
				url: here,
				image: `${here}og.png`,
				canonical: root,
				noindex: number !== null || !release.listed,
				textUrl: release.pages ? `${root}talk.md` : undefined,
			},
		},
		SHORT,
	);
}
