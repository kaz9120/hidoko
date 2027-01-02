// 共有したスライドを見るページ。書いた人のコードはこのサイトでは動かさず、別のサイト
// （stage-site.ts）で動かしたものを枠に映す。枠の外の操作は stage/frame.ts が受け持つ。

import { getCopy } from "../../app/copy";
import type { FrameConfig } from "../../stage/config";
import type { Env } from "../types";
import {
	HTML,
	isRead,
	pageNumber,
	readOnly,
	redirect,
	respond,
	SHORT,
	stored,
} from "./http";
import { framePage } from "./pages";
import type { Share } from "./share";

/** ページを置くところ */
export interface Place {
	/** `https://…/s/<id>/` */
	root: string;
	/** 動かす部品の置き場所 */
	stage: string;
	siteName: string;
	/** 検索に出すか */
	listed: boolean;
}

/** root の下の rest を返す。ないものは null */
export async function sharedTalk(
	request: Request,
	env: Env,
	share: Share,
	rest: string,
	{ root, stage, siteName, listed }: Place,
): Promise<Response | null> {
	if (!isRead(request)) return readOnly();
	const [first = "", second, ...more] = rest.split("/");
	if (more.length > 0) return null;
	const file = (name: string, extra: Record<string, string> = {}) =>
		share.files
			? stored(env, request, `${share.files}/${name}`, SHORT, {
					// 中身は書いた人のものなので、このサイトの一部としては動かさない
					"Content-Security-Policy": "default-src 'none'; sandbox",
					...(listed ? {} : { "X-Robots-Tag": "noindex" }),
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
		if (share.pages && number > share.pages) return redirect(root);
	}

	const ja = /^ja\b/i.test(request.headers.get("accept-language") ?? "");
	const ready = share.pages !== null;
	const here = number ? `${root}${number}/` : root;
	const config: FrameConfig = {
		src: `${env.STAGE_ORIGIN}/s/${share.id}/`,
		root,
		page: number ?? 1,
		fallback: ready,
	};
	return respond(
		framePage({
			lang: ja ? "ja" : "en",
			copy: getCopy(ja ? "ja" : "en").player,
			config,
			script: `${stage}/frame.js?v=${env.CF_VERSION_METADATA.id}`,
			title: share.title,
			files: ready
				? { text: `${root}talk.md`, pdf: `${root}slides.pdf` }
				: undefined,
			meta: {
				siteName,
				title:
					number && share.pages
						? `${share.title} (${number} / ${share.pages})`
						: share.title,
				description: share.description,
				url: here,
				image: ready ? `${here}og.png` : undefined,
				canonical: root,
				noindex: number !== null || !listed,
				textUrl: ready ? `${root}talk.md` : undefined,
			},
		}),
		HTML,
		"no-store",
		{
			"Content-Security-Policy": [
				"default-src 'none'",
				`script-src ${stage}/frame.js`,
				"style-src 'unsafe-inline'",
				"img-src data:",
				"connect-src 'self'",
				// 枠の中から、ほかのサイトへ移動させない
				`frame-src ${new URL(env.STAGE_ORIGIN).origin}`,
				"base-uri 'none'",
				"form-action 'none'",
				"frame-ancestors 'none'",
			].join("; "),
			Vary: "Accept-Language",
			...(listed ? {} : { "X-Robots-Tag": "noindex" }),
		},
	);
}
