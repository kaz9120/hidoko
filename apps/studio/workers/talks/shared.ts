// 共有したスライドを見るページ。studio.y-kaz.com/s/<id>/。書いた人のコードはこのページでは
// 動かさず、閉じ込めた枠（deck-site.ts）に映す。枠の外の操作は stage/frame.ts が受け持つ。

import { getCopy } from "../../app/copy";
import type { FrameConfig } from "../../stage/config";
import type { Env } from "../types";
import { deckRoot } from "./deck";
import {
	framePolicy,
	HTML,
	INERT,
	isRead,
	pageNumber,
	readOnly,
	redirect,
	respond,
	SHORT,
	stored,
} from "./http";
import { framePage } from "./pages";
import { type Share, shareUrl } from "./share";

/** rest は /s/<id>/ のあと。ないものは null */
export async function sharedTalk(
	request: Request,
	env: Env,
	share: Share,
	rest: string,
): Promise<Response | null> {
	if (!isRead(request)) return readOnly();
	const [first = "", second, ...more] = rest.split("/");
	if (more.length > 0) return null;
	const root = shareUrl(env, share.id);
	const file = (name: string, extra: Record<string, string> = {}) =>
		share.files
			? stored(env, request, `${share.files}/${name}`, SHORT, {
					"Content-Security-Policy": INERT,
					"X-Robots-Tag": "noindex",
					...extra,
				})
			: null;
	const number = pageNumber(first);
	if (second === undefined) {
		if (first === "og.png") return file("1.png");
		if (first === "talk.md") return file("talk.md");
		if (/^[\w-]+\.pdf$/.test(first)) {
			return file("slides.pdf", {
				"Content-Disposition": `attachment; filename="slides.pdf"; filename*=UTF-8''${encodeURIComponent(share.title).replace(/['()*]/g, escape)}.pdf`,
			});
		}
		if (number) return redirect(`${root}${number}/`);
		if (first !== "") return null;
	} else {
		if (!number) return null;
		if (second === "og.png") return file(`${number}.png`);
		if (second !== "") return null;
	}

	const ja = /^ja\b/i.test(request.headers.get("accept-language") ?? "");
	const ready = share.pages !== null;
	// 直して増えたページは、画像ができるまで、全体の題と画像を出す
	const known = number && share.pages && number <= share.pages;
	const here = known ? `${root}${number}/` : root;
	const config: FrameConfig = {
		view: "shared",
		src: `${deckRoot(env)}/s/${share.id}/`,
		root,
		page: number ?? 1,
		fallback: ready,
	};
	return respond(
		framePage({
			lang: ja ? "ja" : "en",
			copy: getCopy(ja ? "ja" : "en").player,
			config,
			script: `${env.PUBLIC_ORIGIN}/_stage/frame.js?v=${env.CF_VERSION_METADATA.id}`,
			title: share.title,
			files: ready
				? { text: `${root}talk.md`, pdf: `${root}slides.pdf` }
				: undefined,
			meta: {
				siteName: getCopy("en").site.name,
				title: known
					? `${share.title} (${number} / ${share.pages})`
					: share.title,
				description: share.description,
				url: here,
				image: ready ? `${here}og.png` : undefined,
				canonical: root,
				noindex: true,
				textUrl: ready ? `${root}talk.md` : undefined,
			},
		}),
		HTML,
		"no-store",
		{
			"Content-Security-Policy": framePolicy(env),
			Vary: "Accept-Language",
			"X-Robots-Tag": "noindex",
		},
	);
}
