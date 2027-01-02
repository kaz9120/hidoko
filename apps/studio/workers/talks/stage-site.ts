// stage.y-kaz.com。作品のコードと画像を置くサイト。作品のコードを動かすのはここだけで、
// cookie も API も持たない。見る人が開くのは studio.y-kaz.com のほう（shared.ts）。

import type { Env } from "../types";
import { deckScript, sourceProblems } from "./compile";
import { assetUrl, deckFiles, previewUrl } from "./deck";
import {
	HTML,
	IMMUTABLE,
	isRead,
	pageNumber,
	readOnly,
	redirect,
	respond,
	stagePart,
	stored,
} from "./http";
import { deckPage } from "./pages";
import { shareById, shareUrl } from "./share";

const SCRIPT = "text/javascript; charset=utf-8";

/** 作品のコードを、読み込んでよいもの以外と通信させず、アプリの画面のほかには埋め込ませない */
const deckPolicy = (env: Env, sandbox: boolean) => {
	const here = new URL(env.STAGE_ORIGIN).origin;
	return [
		"default-src 'none'",
		`script-src ${here}`,
		`style-src ${here} 'unsafe-inline' https://fonts.googleapis.com`,
		"font-src https://fonts.gstatic.com data:",
		// slides は、そちらに公開したときの中身が指している
		`img-src ${here} ${env.SLIDES_ORIGIN} data: blob:`,
		`media-src ${here} ${env.SLIDES_ORIGIN}`,
		`connect-src ${here}`,
		"base-uri 'none'",
		"form-action 'none'",
		`frame-ancestors ${here} ${env.PUBLIC_ORIGIN}`,
		// 別のサイトとして扱わせる。単独で開かれても、保存した値や cookie に触れない
		...(sandbox
			? ["sandbox allow-scripts allow-popups allow-popups-to-escape-sandbox"]
			: []),
	].join("; ");
};

export async function stageSite(
	request: Request,
	env: Env,
	path: string,
): Promise<Response> {
	if (!isRead(request)) return readOnly();
	const origin = env.STAGE_ORIGIN;
	const parts = path.split("/").slice(1);
	const [first, second = "", third, fourth] = parts;
	const found =
		first === "_a" && parts.length === 2
			? await stored(env, request, `a/${second}`, IMMUTABLE, {
					// 記事の画面と、閉じ込めて動かすスライドからも読む
					"Cross-Origin-Resource-Policy": "cross-origin",
					"Access-Control-Allow-Origin": "*",
				})
			: first === "_stage" && parts.length === 2
				? await stagePart(env, request, second)
				: first === "p"
					? await preview(env, second, parts)
					: first === "s"
						? await shared(request, env, second, third, fourth, parts.length)
						: path === "/robots.txt"
							? respond("User-agent: *\nDisallow: /\n", "text/plain", IMMUTABLE)
							: null;
	return (
		found ??
		new Response(null, {
			status: 404,
			headers: { "Cache-Control": "no-store" },
		})
	);

	function page(
		config: Parameters<typeof deckPage>[0]["config"],
		deckUrl: string,
		sandbox: boolean,
	) {
		return respond(
			deckPage({
				config,
				deckUrl,
				stage: (file) =>
					`${origin}/_stage/${file}?v=${env.CF_VERSION_METADATA.id}`,
			}),
			HTML,
			"no-store",
			{ "Content-Security-Policy": deckPolicy(env, sandbox) },
		);
	}

	/** 書きかけのスライド。URL を知っている人だけが開ける */
	async function preview(env: Env, key: string, parts: string[]) {
		const work = await env.DB.prepare(
			"SELECT id, date FROM works WHERE preview_key = ? AND kind = 'talk'",
		)
			.bind(key)
			.first<{ id: string; date: string | null }>();
		if (!work || parts.length !== 3) return null;
		if (parts[2] === "deck.js") {
			const files = await deckFiles(env, work.id);
			return respond(
				deckScript(files, work.date, assetUrl(env)),
				SCRIPT,
				"no-store",
			);
		}
		if (parts[2] !== "") return null;
		return page({ view: "present" }, `${previewUrl(env, key)}deck.js`, false);
	}

	/** 共有したスライドの中身。/s/<id>/、/s/<id>/<ページ>/、/s/<id>/deck.js */
	async function shared(
		request: Request,
		env: Env,
		id: string,
		third: string | undefined,
		fourth: string | undefined,
		length: number,
	) {
		const share = await shareById(env, id);
		if (!share) return null;
		const last = new URL(request.url).searchParams.has("last");
		if (third === "deck.js" && length === 3) {
			const files = last ? [] : await deckFiles(env, share.work_id);
			// 書いている途中で動かない版は見せず、前に動いた版を出す
			if (share.files && (last || sourceProblems(files).length > 0)) {
				return stored(env, request, `${share.files}/deck.js`, "no-store");
			}
			const work = await env.DB.prepare("SELECT date FROM works WHERE id = ?")
				.bind(share.work_id)
				.first<{ date: string | null }>();
			return respond(
				deckScript(files, work?.date ?? null, assetUrl(env)),
				SCRIPT,
				"no-store",
			);
		}
		const number = pageNumber(third);
		if (
			!(third === "" && length === 3) &&
			!(number && fourth === "" && length === 4)
		) {
			return null;
		}
		// 中身だけを開いた人は、ページのほうへ送る
		if (request.headers.get("sec-fetch-dest") === "document") {
			return redirect(
				`${shareUrl(env, id)}${number ? `${number}/` : ""}`,
				"no-store",
			);
		}
		return page(
			{ view: "framed", ...(number ? { page: number } : {}) },
			`${origin}/s/${id}/deck.js${last ? "?last" : ""}`,
			true,
		);
	}
}
