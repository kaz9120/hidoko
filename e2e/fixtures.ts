// すべての検査の土台。手元の外へはつながず、画面の裏でエラーが出ていたら失敗にする。

import {
	type BrowserContext,
	test as base,
	expect,
	type Page,
	type Request,
} from "@playwright/test";
import { MEMBER } from "./member";
import { ORIGINS } from "./origins";

export { expect, MEMBER, ORIGINS };

const isLocal = (url: string) => new URL(url).hostname === "localhost";

/** 画面が知っていて扱う応答。ログインしていないときの 401 など */
const EXPECTED = new Set([401]);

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

/** フォントや計測を読みに行かせず、エラーを集める */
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
	context.on("response", (res) => {
		if (isLocal(res.url()) && res.status() >= 400) {
			if (!EXPECTED.has(res.status())) {
				problems.push(`${res.status()} ${res.url()}`);
			}
		}
	});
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
		await watch(context, problems);
		await use(context);
	},
	newDevice: async ({ browser, problems, contextOptions }, use) => {
		const devices: BrowserContext[] = [];
		await use(async () => {
			const device = await browser.newContext(contextOptions);
			await watch(device, problems);
			devices.push(device);
			return device;
		});
		for (const device of devices) await device.close();
	},
});
