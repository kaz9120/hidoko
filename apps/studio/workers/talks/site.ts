// slides.y-kaz.com。作者のスライドを並べるサイト。公開したときに写した中身をそのまま出し、
// 共有を止めたものは出さない。cookie も API も持たない。

import type { StageConfig } from "../../stage/config";
import type { Env } from "../types";
import {
	HTML,
	IMMUTABLE,
	isRead,
	pageNumber,
	readOnly,
	redirect,
	respond,
	SHORT,
	stagePart,
	stored,
} from "./http";
import {
	deckPage,
	indexPage,
	notFoundPage,
	type Release,
	sitemap,
} from "./pages";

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

const RELEASES = `SELECT releases.* FROM releases JOIN shares USING (work_id) WHERE active = 1`;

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
	if (!isRead(request)) return readOnly();
	const parts = path.split("/").slice(1);
	const [first = "", second = ""] = parts;
	const stage = (file: string) =>
		`${origin}/_stage/${file}?v=${env.CF_VERSION_METADATA.id}`;
	const page = (options: Parameters<typeof deckPage>[0], cache: string) =>
		respond(deckPage(options), HTML, cache, {
			"Content-Security-Policy": deckPolicy(env),
		});

	if (path === "/" || path === "/sitemap.xml") {
		const { results } = await env.DB.prepare(
			`${RELEASES} AND listed = 1 ORDER BY date DESC, published_at DESC`,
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
	if (first === "_stage" && parts.length === 2) {
		return (await stagePart(env, request, second)) ?? notFound();
	}
	// 書きかけのスライドは、前はここにあった
	if (first === "p")
		return redirect(`${env.PUBLIC_ORIGIN}${path}${url.search}`, "no-store");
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
	const release = await env.DB.prepare(`${RELEASES} AND slug = ?`)
		.bind(slug)
		.first<Release>();
	if (!release) return null;
	const root = `${env.SLIDES_ORIGIN}/${slug}/`;
	if (second === undefined) return redirect(root);
	const file = (name: string) =>
		stored(
			env,
			request,
			`r/${release.work_id}/${release.version}/${name}`,
			SHORT,
		);

	if (parts.length === 2) {
		if (second === "deck.js") return file("deck.js");
		if (second === "og.png") return file("1.png");
		if (second === "talk.md") return file("talk.md");
		if (second === `${slug}.pdf`) return file("slides.pdf");
	}
	const number = pageNumber(second);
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
				siteName: "slides.y-kaz.com",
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
