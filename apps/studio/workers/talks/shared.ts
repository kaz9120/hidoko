// 共有したスライドを見るページ。studio.y-kaz.com/s/<id>/。書いた人のコードはこのページでは
// 動かさず、閉じ込めた枠（deck-site.ts）に映す。枠の外の操作は stage/frame.ts が受け持つ。

import { getCopy } from "../../app/copy";
import type { FrameConfig } from "../../stage/config";
import type { Env } from "../types";
import { sharedDeckUrl } from "./deck";
import {
	HTML,
	INERT,
	isJapanese,
	isRead,
	outerHeaders,
	pageNumber,
	readOnly,
	redirect,
	respond,
	SHORT,
	stored,
} from "./http";
import { framePage } from "./pages";
import { type Share, shareUrl } from "./share";

/** ほかのサイトの URL で見せるときの、そのサイト */
export interface Site {
	/** 作品の URL の根。"/" で終わる */
	root: string;
	name: string;
}

const isThemeWork = async (env: Env, workId: string) =>
	(await env.DB.prepare("SELECT 1 FROM works WHERE id = ? AND kind = 'theme'")
		.bind(workId)
		.first()) !== null;

/** rest は /s/<id>/ のあと。ないものは null。site があれば、検索にも出す */
export async function sharedTalk(
	request: Request,
	env: Env,
	share: Share,
	rest: string,
	site?: Site,
): Promise<Response | null> {
	if (!isRead(request)) return readOnly();
	const [first = "", second, ...more] = rest.split("/");
	if (more.length > 0) return null;
	const root = site?.root ?? shareUrl(env, share.id);
	const hidden: Record<string, string> = site
		? {}
		: { "X-Robots-Tag": "noindex" };
	const file = (name: string, extra: Record<string, string> = {}) =>
		share.files
			? stored(env, request, `${share.files}/${name}`, SHORT, {
					"Content-Security-Policy": INERT,
					...hidden,
					...extra,
				})
			: null;
	const number = pageNumber(first);
	if (second === undefined) {
		if (first === "og.png") return file("1.png");
		if (first === "talk.md") {
			const res = await file("talk.md");
			if (!site || !res?.ok) return res;
			// 作ったときは、共有の URL を書いてある
			const text = await res.text();
			return new Response(text.replaceAll(shareUrl(env, share.id), root), res);
		}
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

	const ja = isJapanese(request);
	const ready = share.pages !== null;
	const isTheme = await isThemeWork(env, share.work_id);
	// 直して増えたページは、画像ができるまで、全体の題と画像を出す
	const known = number && share.pages && number <= share.pages;
	const here = known ? `${root}${number}/` : root;
	const config: FrameConfig = {
		view: "shared",
		src: sharedDeckUrl(env, share.id),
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
			files:
				ready && !isTheme
					? { text: `${root}talk.md`, pdf: `${root}slides.pdf` }
					: undefined,
			// 足す前に確かめる画面へ。足すのは、その画面のボタンを押したとき
			add: isTheme ? `${env.PUBLIC_ORIGIN}/themes/add/${share.id}` : undefined,
			meta: {
				siteName: site?.name ?? getCopy("en").site.name,
				title: known
					? `${share.title} (${number} / ${share.pages})`
					: share.title,
				description: share.description,
				url: here,
				image: ready ? `${here}og.png` : undefined,
				canonical: root,
				// ページごとの URL は、全体の URL にまとめる
				noindex: !site || number !== null,
				textUrl: ready && !isTheme ? `${root}talk.md` : undefined,
			},
		}),
		HTML,
		"no-store",
		{
			...outerHeaders(env),
			Vary: "Accept-Language",
			...hidden,
		},
	);
}
