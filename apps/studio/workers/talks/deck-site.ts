// studio.y-kaz.com/_deck/。作品のコードと画像を配る。
//
// 書いた人のコードが、ログインの cookie と API を持つアプリと同じホスト名で動くので、ここから返す
// ものにはすべて CSP の sandbox を付け、allow-same-origin を決して足さない。ブラウザは中身を
// 別のサイト（オリジンなし）として扱い、cookie、保存した値、API、外側の画面に触れさせない。
// iframe の sandbox 属性だけに頼ると、URL を直接開かれたときに外れる。

import type { Lang } from "../themes/sample";
import type { Env } from "../types";
import { type DeckFile, deckScript, sourceProblems } from "./compile";
import {
	assetUrl,
	deckFiles,
	deckRoot,
	sharedDeckUrl,
	sharedFiles,
} from "./deck";
import {
	HTML,
	IMMUTABLE,
	INERT,
	isJapanese,
	isRead,
	pageNumber,
	readOnly,
	redirect,
	respond,
	stored,
} from "./http";
import { deckPage } from "./pages";
import { shareById, shareUrl } from "./share";
import { workOfTicket } from "./ticket";

/** 読み込んでよいものも、同じホスト名の中の、作品の置き場所と動かす部品だけにする */
const deckPolicy = (env: Env, popups: boolean, isShared: boolean) => {
	const deck = `${deckRoot(env)}/`;
	const stage = `${env.PUBLIC_ORIGIN}/_stage/`;
	// 前に slides.y-kaz.com へ公開したときの中身は、そちらの画像を指している
	const assets = `${deck}a/ ${env.SLIDES_ORIGIN}/_a/`;
	return [
		"default-src 'none'",
		`script-src ${deck} ${stage}`,
		`style-src ${stage} 'unsafe-inline' https://fonts.googleapis.com`,
		"font-src https://fonts.gstatic.com data:",
		`img-src ${assets} data: blob:`,
		`media-src ${assets}`,
		`connect-src ${assets}`,
		"base-uri 'none'",
		"form-action 'none'",
		`frame-ancestors ${env.PUBLIC_ORIGIN}${isShared ? ` ${env.EMBED_ORIGIN}` : ""}`,
		`sandbox allow-scripts${popups ? " allow-popups allow-popups-to-escape-sandbox" : ""}`,
	].join("; ");
};

const page = (
	request: Request,
	env: Env,
	config: Parameters<typeof deckPage>[0]["config"],
	deckUrl: string,
) =>
	respond(
		deckPage({
			config,
			deckUrl,
			stage: (file) =>
				`${env.PUBLIC_ORIGIN}/_stage/${file}?v=${env.CF_VERSION_METADATA.id}`,
		}),
		HTML,
		"no-store",
		{
			// 枠の中では、スライドのリンクを開けるようにする。撮影では、窓を開かせない
			"Content-Security-Policy": deckPolicy(
				env,
				!isDirect(request),
				config.view === "framed",
			),
		},
	);

/** 枠ではなく、そのまま開いたか。撮影のブラウザも、こちらになる */
const isDirect = (request: Request) =>
	request.headers.get("sec-fetch-dest") === "document";

const script = (env: Env, files: DeckFile[], date: string | null) =>
	respond(
		deckScript(files, date, assetUrl(env)),
		"text/javascript; charset=utf-8",
		"no-store",
	);

/** path は /_deck/ のあと */
export async function deckSite(
	request: Request,
	env: Env,
	path: string,
): Promise<Response> {
	const res = isRead(request)
		? ((await find(request, env, path.split("/"))) ??
			new Response(null, {
				status: 404,
				headers: { "Cache-Control": "no-store" },
			}))
		: readOnly();
	// 上の決まりを、返すものを足したときも外れないように、出口で守る
	if (!/\bsandbox\b/.test(res.headers.get("Content-Security-Policy") ?? "")) {
		res.headers.set("Content-Security-Policy", INERT);
	}
	return res;
}

async function find(
	request: Request,
	env: Env,
	parts: string[],
): Promise<Response | null> {
	const [kind, id = "", ...rest] = parts;
	if (kind === "a" && rest.length === 0) {
		return stored(env, request, `a/${id}`, IMMUTABLE, {
			// 閉じ込めて動かすスライドからも読む
			"Cross-Origin-Resource-Policy": "cross-origin",
			"Access-Control-Allow-Origin": "*",
		});
	}
	if (kind === "p") return draft(request, env, id, rest);
	if (kind === "s") return shared(request, env, id, rest);
	return null;
}

/** テーマの見本の言葉。撮るときは、日本語の書体も確かめられるように日本語にする */
const langOf = (request: Request): Lang =>
	isDirect(request) || isJapanese(request) ? "ja" : "en";

const deckQuery = (request: Request): Lang =>
	new URL(request.url).searchParams.get("lang") === "en" ? "en" : "ja";

/** 書きかけのスライドと、テーマの見本。/p/<鍵>/ と /p/<鍵>/deck.js */
async function draft(request: Request, env: Env, key: string, rest: string[]) {
	if (rest.length !== 1) return null;
	const work = await workOfTicket(env, key);
	if (!work) return null;
	if (rest[0] === "deck.js") {
		return script(
			env,
			await deckFiles(env, work.id, deckQuery(request)),
			work.date,
		);
	}
	return rest[0] === ""
		? page(
				request,
				env,
				{ view: "present" },
				`${deckRoot(env)}/p/${key}/deck.js?lang=${langOf(request)}`,
			)
		: null;
}

/** 共有したスライド。/s/<id>/、/s/<id>/<ページ>/、/s/<id>/deck.js */
async function shared(
	request: Request,
	env: Env,
	id: string,
	rest: string[],
): Promise<Response | null> {
	const share = await shareById(env, id);
	if (!share) return null;
	const { searchParams } = new URL(request.url);
	const last = searchParams.has("last");
	if (rest.length === 1 && rest[0] === "deck.js") {
		const files = last
			? []
			: await sharedFiles(env, share.work_id, deckQuery(request));
		// 書いている途中で動かない版は見せず、前に動いた版を出す
		if (share.files && (last || sourceProblems(files).length > 0)) {
			return stored(env, request, `${share.files}/deck.js`, "no-store");
		}
		const work = await env.DB.prepare("SELECT date FROM works WHERE id = ?")
			.bind(share.work_id)
			.first<{ date: string | null }>();
		return script(env, files, work?.date ?? null);
	}
	const number = pageNumber(rest[0]);
	const isPage =
		(rest.length === 1 && rest[0] === "") ||
		(number !== null && rest.length === 2 && rest[1] === "");
	if (!isPage) return null;
	// 中身だけを開いた人は、操作の帯があるページへ送る。撮影のブラウザには、そのまま見せる
	if (isDirect(request) && !searchParams.has("shot")) {
		return redirect(
			`${shareUrl(env, id)}${number ? `${number}/` : ""}`,
			"no-store",
		);
	}
	return page(
		request,
		env,
		{ view: "framed", ...(number ? { page: number } : {}) },
		`${sharedDeckUrl(env, id)}deck.js?lang=${langOf(request)}${last ? "&last" : ""}`,
	);
}
