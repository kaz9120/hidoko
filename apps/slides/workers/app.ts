// slides.y-kaz.com。作者のスライドを並べるサイト。何をどの URL で見せるかだけを持ち、
// スライドそのものはブランドスタジオの共有から受け取る。共有を止めると、ここからも消える。

import { indexPage, notFoundPage, sitemap } from "./pages";
import { TALKS } from "./talks";

interface Shared {
	id: string;
	title: string;
	description: string;
}

/** ブランドスタジオの窓口（apps/studio/workers/talks/embed.ts） */
export interface Studio {
	list(ids: string[]): Promise<Shared[]>;
	page(
		request: Request,
		id: string,
		rest: string,
		site: { root: string; name: string },
	): Promise<Response | null>;
}

export interface Env {
	STUDIO: Studio;
	ORIGIN: string;
	STUDIO_ORIGIN: string;
}

const HTML = "text/html; charset=utf-8";

const respond = (body: string, type: string, status = 200) =>
	new Response(body, {
		status,
		headers: {
			"Content-Type": type,
			"Cache-Control": status === 200 ? "public, max-age=300" : "no-store",
			"X-Content-Type-Options": "nosniff",
			"Referrer-Policy": "strict-origin-when-cross-origin",
		},
	});

/** 並べる発表のうち、いま共有しているもの */
async function listed(env: Env) {
	const shared = await env.STUDIO.list(TALKS.map((talk) => talk.share));
	return TALKS.flatMap((talk) => {
		const found = shared.find(({ id }) => id === talk.share);
		return found ? [{ ...talk, title: found.title }] : [];
	});
}

async function route(request: Request, env: Env): Promise<Response> {
	if (request.method !== "GET" && request.method !== "HEAD") {
		return new Response(null, { status: 405, headers: { Allow: "GET, HEAD" } });
	}
	const { pathname, search } = new URL(request.url);
	if (pathname === "/") {
		return respond(indexPage(env.ORIGIN, await listed(env)), HTML);
	}
	if (pathname === "/sitemap.xml") {
		return respond(sitemap(env.ORIGIN, await listed(env)), "application/xml");
	}
	if (pathname === "/robots.txt") {
		return respond(
			`User-agent: *\nAllow: /\n\nSitemap: ${env.ORIGIN}/sitemap.xml\n`,
			"text/plain",
		);
	}
	const [, slug = "", ...rest] = pathname.split("/");
	// 前はここに、スライドの画像と、書きかけのスライドがあった
	if (slug === "_a") {
		return Response.redirect(
			`${env.STUDIO_ORIGIN}/_deck/a/${rest.join("/")}`,
			301,
		);
	}
	if (slug === "p") {
		return Response.redirect(`${env.STUDIO_ORIGIN}${pathname}${search}`, 302);
	}
	const talk = TALKS.find((t) => t.slug === slug);
	const root = `${env.ORIGIN}/${slug}/`;
	if (talk && rest.length === 0) return Response.redirect(root, 302);
	const page =
		talk &&
		(await env.STUDIO.page(request, talk.share, rest.join("/"), {
			root,
			name: new URL(env.ORIGIN).host,
		}));
	return page ?? respond(notFoundPage(env.ORIGIN), HTML, 404);
}

export default {
	async fetch(request, env) {
		try {
			return await route(request, env);
		} catch (err) {
			console.error("[slides] unhandled error", err);
			return respond("Something went wrong.", "text/plain", 500);
		}
	},
} satisfies ExportedHandler<Env>;
