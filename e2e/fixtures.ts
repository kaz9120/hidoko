// すべての検査の土台。手元の外へはつながず、画面の裏でエラーが出ていたら失敗にする。

import {
	type BrowserContext,
	test as base,
	expect,
	type Page,
	type Request,
	type Response,
} from "@playwright/test";
import { MEMBER } from "./member";
import { ORIGINS } from "./origins";

export { expect, MEMBER, ORIGINS };

const isLocal = (url: string) => new URL(url).hostname === "localhost";

/** アプリのログインの cookie */
const APP_SESSION = "__Host-session";
/** 検査の中で切れたことにした、ログインの cookie */
const expired = new Set<string>();

/** ログインの印を付けずに、または切れた印で頼んで、断られた。画面はこれを見てログインへ案内する */
const isSignedOut = async (res: Response) => {
	if (res.status() !== 401) return false;
	// 手元では全アプリが localhost なので、ほかのアプリのログインの cookie も一緒に付いてくる
	const isId = new URL(res.url()).origin === ORIGINS["hidoko-id"];
	const name = `${isId ? "hidoko_session" : APP_SESSION}=`;
	const cookie = (await res.request().headerValue("cookie")) ?? "";
	const session = cookie.split("; ").find((part) => part.startsWith(name));
	return !session || expired.has(session.slice(name.length));
};

/**
 * 開いているアプリのログインが切れたことにする。cookie を消すだけだと、途中だった読み込みの
 * 返事が cookie を延ばして元に戻すので、サーバーの側で終わらせる。
 */
export async function expireLogin(page: Page) {
	for (const { name, value } of await page.context().cookies(page.url())) {
		if (name === APP_SESSION) expired.add(value);
	}
	await page.evaluate(() => fetch("/api/signout", { method: "POST" }));
	await page.context().clearCookies();
}

/** 画面が動き出すのを待つ。HTML だけが先に出るので、すぐ押しても何も起きない */
export const started = (page: Page) =>
	page.waitForFunction(() =>
		[...document.querySelectorAll("button, a")].some((el) =>
			Object.keys(el).some((key) => key.startsWith("__react")),
		),
	);

/** 検査ごとに別の家からつないだことにする。同じだと、ログインの回数制限にかかる */
const randomIp = () =>
	`10.${crypto.getRandomValues(new Uint8Array(3)).join(".")}`;

/** フォントや計測を読みに行かせず、エラーを集める。返す関数で、集め終わるのを待つ */
async function watch(context: BrowserContext, problems: string[]) {
	await context.setExtraHTTPHeaders({ "CF-Connecting-IP": randomIp() });
	await context.route(
		(url) => !isLocal(url.href),
		(route) =>
			// 保存する画像に文字の形を埋め込むとき、読めないと失敗にするので、空で返す
			/^https:\/\/fonts\.(googleapis|gstatic)\.com\//.test(
				route.request().url(),
			)
				? route.fulfill({
						contentType: "text/css",
						headers: { "Access-Control-Allow-Origin": "*" },
						body: "",
					})
				: route.abort(),
	);
	context.on("weberror", (e) => problems.push(String(e.error())));
	context.on("console", (message) => {
		// 読み込みの失敗は、下で URL ごとに見る
		const text = message.text();
		if (
			message.type() === "error" &&
			!text.startsWith("Failed to load resource")
		) {
			problems.push(`console: ${text}`);
		}
	});
	// 応答のないまま終わった読み込み。画面を移ると、前の画面の読み込みは取り消される
	let opened = 0;
	const startedAt = new WeakMap<Request, number>();
	context.on("request", (req) => {
		if (req.isNavigationRequest()) opened++;
		startedAt.set(req, opened);
	});
	context.on("requestfailed", (req) => {
		const reason = req.failure()?.errorText;
		const isCanceled =
			startedAt.get(req) !== opened || reason === "net::ERR_ABORTED";
		if (isLocal(req.url()) && !isCanceled) {
			problems.push(`${reason} ${req.url()}`);
		}
	});
	const responses: Promise<void>[] = [];
	const inspect = async (res: Response) => {
		if (!(await isSignedOut(res))) {
			problems.push(`${res.status()} ${res.url()}`);
		}
	};
	context.on("response", (res) => {
		if (isLocal(res.url()) && res.status() >= 400) {
			responses.push(inspect(res));
		}
	});
	return () => Promise.all(responses);
}

export const test = base.extend<{
	problems: string[];
	/** もう 1 台の端末 */
	newDevice: () => Promise<BrowserContext>;
}>({
	// biome-ignore lint/correctness/noEmptyPattern: Playwright が引数の分割代入を求める
	problems: async ({}, use) => {
		const problems: string[] = [];
		await use(problems);
		expect(problems).toEqual([]);
	},
	context: async ({ context, problems }, use) => {
		const finish = await watch(context, problems);
		await use(context);
		await finish();
	},
	newDevice: async ({ browser, problems, contextOptions }, use) => {
		const closers: (() => Promise<unknown>)[] = [];
		await use(async () => {
			const device = await browser.newContext(contextOptions);
			const finish = await watch(device, problems);
			closers.push(finish, () => device.close());
			return device;
		});
		for (const close of closers) await close();
	},
});
