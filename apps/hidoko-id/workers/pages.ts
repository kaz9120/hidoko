// 画面の HTML を選ぶ。react-router.config.ts の prerender で作った、中身の入った HTML が
// あればそれを返し、なければ中身のない index.html に任せる。

import type { Locale } from "app-kit/copy";
import { readSessionToken } from "./session";

/** 中身の入った HTML がある画面と、その HTML のまま開いてよい ? の後ろの名前。 */
const PRERENDERED: Record<string, (param: string) => boolean> = {
	// 再認証の知らせやエラーを出すときは、開いてから組み立てる。
	"/signin": (param) => param === "return_to",
	// 枠とメニューだけ。中身は、届いたあとに initialMe で描く。
	"/account": () => true,
	"/account/credentials": () => true,
	"/account/apps": () => true,
	"/account/sessions": () => true,
	"/account/danger": () => true,
	"/terms": () => true,
	"/privacy": () => true,
};

/** 画面が選ぶのと同じ決め方（app/lib/locale.ts）で、ブラウザの設定から言語を選ぶ。 */
function pageLocale(request: Request): Locale {
	const languages = request.headers.get("accept-language") ?? "";
	return languages.match(/(?:^|,)\s*(ja|en)\b/i)?.[1]?.toLowerCase() === "ja"
		? "ja"
		: "en";
}

const pathOf = (url: URL) => url.pathname.replace(/(.)\/$/, "$1");

/** ASSETS から読む HTML のパス。 */
export function pageAsset(request: Request): string {
	const url = new URL(request.url);
	const path = pathOf(url);
	const allows = Object.hasOwn(PRERENDERED, path)
		? PRERENDERED[path]
		: undefined;
	if (!allows || ![...url.searchParams.keys()].every(allows)) return "/";
	return `${pageLocale(request) === "ja" ? "/ja" : ""}${path}/`;
}

const isAccount = (path: string) =>
	path === "/account" || path.startsWith("/account/");

/**
 * 開いても別の画面へ移るだけのときは、画面を読み込ませずに行き先を返す。cookie があるかだけを
 * 見て、有効かどうかは移った先の API に任せる。
 */
export function pageRedirect(request: Request): string | null {
	const url = new URL(request.url);
	const path = pathOf(url);
	const signedIn = Boolean(readSessionToken(request));
	if (path === "/" && signedIn) return "/account";
	if (path === "/") {
		const returnTo = url.searchParams.get("return_to");
		return signinPath(returnTo);
	}
	if (isAccount(path) && !signedIn) return signinPath(path + url.search);
	return null;
}

const signinPath = (returnTo: string | null) =>
	returnTo
		? `/signin?${new URLSearchParams({ return_to: returnTo })}`
		: "/signin";

/** アカウントの画面なら、/api/me の答えを一緒に渡す（withInitialMe）。 */
export const needsMe = (request: Request): boolean =>
	request.method === "GET" && isAccount(pathOf(new URL(request.url)));

/**
 * /api/me の答えを HTML の最後に入れる。画面が開いてから聞きに行く往復が要らなくなる。
 * 枠は答えを待たずに先に送る。取れなかったときは入れず、画面から聞かせる。
 */
export function withInitialMe(page: Response, me: Promise<Response>): Response {
	const json = me
		.then((res) => (res.ok || res.status === 401 ? res.text() : null))
		.catch(() => null);
	return new HTMLRewriter()
		.on("body", {
			element(body) {
				body.onEndTag(async (end) => {
					const text = await json;
					if (!text) return;
					// "<" を残すと、表示名などで script を閉じられてしまう。
					const safe = text.replaceAll("<", "\\u003c");
					end.before(
						`<script type="application/json" id="initial-me">${safe}</script>`,
						{ html: true },
					);
				});
			},
		})
		.transform(page);
}
