// 書いた記事が残ることと、共有したスライドのコードが閉じ込められていること。

import type { Page } from "@playwright/test";
import { fillSignIn } from "./account";
import { check } from "./check";
import { expect, expireLogin, ORIGINS, test } from "./fixtures";

async function signIn(page: Page) {
	await page.goto(ORIGINS.studio);
	await page.getByRole("link", { name: "ログイン" }).click();
	await fillSignIn(page);
	await page.getByRole("button", { name: "許可する" }).click();
	await expect(
		page.getByRole("button", { name: "新しい記事" }).first(),
	).toBeVisible();
}

test("ログインして記事を書き、開き直しても残る", async ({ page }) => {
	const name = `薪の割り方 ${crypto.randomUUID()}`;
	await signIn(page);

	await page.getByRole("button", { name: "新しい記事" }).first().click();
	const title = page.getByRole("textbox", { name: "タイトル" });
	const body = page.getByRole("textbox", { name: "本文" });
	await title.fill(name);
	await body.fill("## 道具\n\n斧を使う。");
	await page.getByRole("button", { name: "保存" }).click();
	await expect(page.getByText("保存しました")).toBeVisible();

	await page.reload();
	await expect(title).toHaveValue(name);
	await expect(body).toHaveValue("## 道具\n\n斧を使う。");

	await check(page, page.url());
	await check(page, `${ORIGINS.studio}/nowhere`);

	await page.goto(ORIGINS.studio);
	await expect(page.getByRole("link", { name })).toBeVisible();
});

test("ログインが切れても、書きかけを持ったまま元の画面に戻る", async ({
	page,
}) => {
	const logIn = async () => {
		await fillSignIn(page);
		await page.getByRole("button", { name: "許可する" }).click();
	};
	await signIn(page);
	await page.getByRole("button", { name: "新しい記事" }).first().click();
	const body = page.getByRole("textbox", { name: "本文" });
	await body.fill("書きかけの文");
	const title = page.getByRole("textbox", { name: "タイトル" });
	await title.fill("書きかけの題");
	const url = page.url();

	await expireLogin(page);
	const expired = page.getByRole("alertdialog", {
		name: "ログインが切れました",
	});
	await expect(expired).toBeVisible();
	await expired.getByRole("button", { name: "ログイン" }).click();
	await logIn();
	await page.waitForURL(url);
	await expect(body).toHaveValue("書きかけの文");
	await expect(title).toHaveValue("書きかけの題");
	await expect(page).toHaveTitle(/^書きかけの題/);
	await page.getByRole("button", { name: "保存" }).click();
	await expect(page.getByText("保存しました")).toBeVisible();

	// ログインしていない人がリンクを開くと、そのままログインへ進み、終わるとそのページが出る
	await expireLogin(page);
	await page.goto(`${url}?a=1`);
	await logIn();
	await page.waitForURL(`${url}?a=1`);
	await expect(body).toHaveValue("書きかけの文");
});

/** 読めてはいけないものを試し、結果を画面に書くスライド */
const PRYING = `import { defineScene } from "@hokuchi/stage";
const attempt = (name, run) => {
	try { run(); return name + " に届いた"; } catch { return name + " は届かない"; }
};
const results = [
	attempt("cookie", () => document.cookie),
	attempt("保存した値", () => localStorage.length),
	attempt("外側の画面", () => window.parent.document.title),
	attempt("データベース", () => indexedDB.open("x")),
];
export default defineScene({
	id: "cover",
	steps: 2,
	Component: () => <p style={{ fontSize: 40 }}>{self.origin} {results.join("、")}<a href="https://y-kaz.com/" aria-label="作者のサイト" /></p>,
});
`;

test("共有したスライドは誰でも開け、そのコードは見る人のログインに触れられない", async ({
	page,
	newDevice,
}) => {
	await signIn(page);
	const id = await page.evaluate(async (code) => {
		const call = async (method: string, path: string, body?: string) => {
			const res = await fetch(`/api/works${path}`, { method, body });
			if (!res.ok) throw new Error(`${method} ${path}: ${res.status}`);
			return res;
		};
		const talk = JSON.stringify({ kind: "talk", title: "焚き火の話" });
		const { id } = await (await call("POST", "", talk)).json();
		const file = `/${id}/file?path=scenes/cover.tsx&base=0`;
		await call("DELETE", file);
		await call("PUT", file, code);
		return id as string;
	}, PRYING);

	await page.goto(`${ORIGINS.studio}/works/${id}`);
	await page.getByRole("button", { name: "共有", exact: true }).click();
	const open = page.getByRole("link", { name: "開く", exact: true });
	const url = (await open.getAttribute("href")) ?? "";

	// 書いた本人（ログイン中）と、ログインしていない人
	const guest = await (await newDevice()).newPage();
	for (const viewer of [page, guest]) {
		await viewer.goto(url);
		await expect(viewer.getByText("1 / 2")).toBeVisible();
		await expect(
			viewer.frameLocator("#stage").locator(".pan:not([aria-hidden=true])"),
		).toHaveText(
			"null cookie は届かない、保存した値 は届かない、外側の画面 は届かない、データベース は届かない",
		);
		// スライドの中のリンクは、キーでも開ける（ページは進まない）
		const opened = viewer.waitForEvent("popup");
		await viewer
			.frameLocator("#stage")
			.getByRole("link", { name: "作者のサイト" })
			.first()
			.press("Enter");
		await (await opened).close();
		await expect(viewer.getByText("1 / 2")).toBeVisible();
		await viewer.getByRole("button", { name: "次へ" }).click();
		await expect(viewer.getByText("2 / 2")).toBeVisible();
		await expect(viewer).toHaveURL(`${url}2/`);
	}
});

/** 外へつながる道を探し、結果を表紙の枠に書くテーマ */
const PRYING_THEME = `import { defineTheme } from "@hokuchi/stage";
import "./theme.css";
const nested = () => {
	const frame = document.createElement("iframe");
	document.documentElement.append(frame);
	try { return typeof frame.contentWindow.RTCPeerConnection; } catch { return "undefined"; } finally { frame.remove(); }
};
const found = [typeof RTCPeerConnection, nested()].join();
const Cover = () => <p>{found} {location.pathname.split("/").length}</p>;
export default defineTheme({ Cover });
`;

test("テーマを選び、共有のリンクを開ける。テーマのコードは外へつながる道を持たない", async ({
	page,
}) => {
	await signIn(page);
	const ids = await page.evaluate(async (code) => {
		const call = async (method: string, path: string, body?: string) => {
			const res = await fetch(`/api/${path}`, { method, body });
			if (!res.ok) throw new Error(`${method} ${path}: ${res.status}`);
			return res;
		};
		const talk = JSON.stringify({ kind: "talk", title: "薪の話" });
		const { id } = await (await call("POST", "works", talk)).json();
		const { themes } = await (await call("GET", "themes")).json();
		const theme = themes[0].id as string;
		const file = `works/${theme}/file?path=theme.tsx&base=0`;
		await call("DELETE", file);
		await call("PUT", file, code);
		return { talk: id as string, theme };
	}, PRYING_THEME);

	await page.goto(`${ORIGINS.studio}/works/${ids.talk}`);
	await expect(page.frameLocator("iframe").getByText("undefined")).toHaveText(
		"undefined,undefined 5",
	);

	await check(page, `${ORIGINS.studio}/themes`);
	await check(page, `${ORIGINS.studio}/works/${ids.theme}`);
	await page.getByRole("button", { name: "共有", exact: true }).click();
	const open = page.getByRole("link", { name: "開く", exact: true });
	await page.goto((await open.getAttribute("href")) ?? "");
	await page.getByRole("link", { name: "テーマに足す" }).click();
	await expect(page.getByRole("link", { name: "テーマを開く" })).toBeVisible();
	await check(page, page.url());
});

const TALK = `import { defineScene, defineTalk } from "@hokuchi/stage";
import photo from "./assets/photo.svg";
const text = (id) => defineScene({ id, steps: 1, Component: () => <p>{id}</p> });
const last = defineScene({
	id: "last",
	steps: 1,
	Component: () => <img src={photo} alt="焚き火の写真" />,
});
export default defineTalk({
	title: "薪の話",
	scenes: [text("one"), text("two"), text("three"), last],
});
`;
const BOARD = `# 薪の話
聴衆: 火を見たい人
持ち時間: 10 分

## 1. はじめに

### one — 一つ目

1. 薪の山
   > はじめの話

### two — 二つ目

1. 斧

### three — 三つ目

1. 火

### last — 四つ目

1. 写真
`;
const PHOTO = `<svg xmlns="http://www.w3.org/2000/svg" width="40" height="30"><rect width="40" height="30" fill="red"/></svg>`;

test("絵コンテで話すことを直し、回線が切れても最後まで発表できる", async ({
	page,
}) => {
	await signIn(page);
	const id = await page.evaluate(
		async ([talk, board, photo]) => {
			const call = async (method: string, path: string, body: BodyInit) => {
				const res = await fetch(`/api/works${path}`, { method, body });
				if (!res.ok) throw new Error(`${method} ${path}: ${res.status}`);
				return res;
			};
			const work = JSON.stringify({ kind: "talk", title: "薪の話" });
			const { id } = await (await call("POST", "", work)).json();
			const write = async (path: string, body: string) => {
				const url = `/api/works/${id}/file?path=${path}`;
				const { updatedAt } = await (await fetch(url)).json();
				await call("PUT", `/${id}/file?path=${path}&base=${updatedAt}`, body);
			};
			await call("POST", `/${id}/assets?path=assets/photo.svg`, photo);
			await write("storyboard.md", board);
			await write("talk.tsx", talk);
			return id as string;
		},
		[TALK, BOARD, PHOTO] as const,
	);

	const url = `${ORIGINS.studio}/works/${id}`;
	await page.goto(url);
	const note = page.getByRole("textbox", { name: "話すこと one/0" });
	await expect(note).toHaveValue("はじめの話");
	await page.getByRole("button", { name: "絵コンテ" }).click();
	await expect(page.getByText("聴衆: 火を見たい人")).toBeVisible();
	await page
		.getByRole("textbox", { name: "話すこと two/0" })
		.fill("斧の話\n\nそれから、薪の話");
	await note.fill("焚き火の話");
	await expect(async () => {
		const res = await page.request.get(
			`${ORIGINS.studio}/api/works/${id}/file?path=storyboard.md`,
		);
		const { body } = await res.json();
		expect(body).toBe(
			BOARD.replace("1. 斧", "1. 斧\n   > 斧の話\n   >\n   > それから、薪の話"),
		);
	}).toPass();

	// 書いている間に AI がほかの所を変えても、両方が残る
	await page.evaluate(async (path) => {
		const { body, updatedAt } = await (await fetch(path)).json();
		const next = body.replace("火を見たい人", "薪を割る人");
		await fetch(`${path}&base=${updatedAt}`, { method: "PUT", body: next });
	}, `/api/works/${id}/file?path=storyboard.md`);

	// 欄を離れると保存する。画面の文字を押すと、スライドのその状態が開く
	await page.getByRole("button", { name: "斧" }).click();
	await expect(
		page.getByRole("textbox", { name: "話すこと two/0" }),
	).toHaveValue("斧の話\n\nそれから、薪の話");
	await check(page, url);
	await expect(note).toHaveValue("焚き火の話");
	await page.getByRole("button", { name: "絵コンテ" }).click();
	await expect(page.getByText("聴衆: 薪を割る人")).toBeVisible();
	await page.getByRole("button", { name: "スライド", exact: true }).click();

	const play = await page
		.getByRole("link", { name: "再生" })
		.getAttribute("href");
	// 遅い回線でも、画像を最後まで読んでから切れたことにする
	await page.route("**/_deck/a/**", async (route) => {
		await new Promise((done) => setTimeout(done, 1000));
		await route.continue();
	});
	const t0 = Date.now();
	const log = (...x: unknown[]) => console.log("DIAG", Date.now() - t0, ...x);
	for (const ev of ["request", "requestfinished", "requestfailed"] as const)
		page.on(ev, (r) => log(ev, r.url().slice(-60), r.failure()?.errorText ?? ""));
	log(page.context().browser()?.version());
	for (let n = 0; n < 4; n++) {
		const loaded = page.waitForEvent("requestfinished", (req) =>
			req.url().includes("/_deck/a/"),
		);
		await page.goto(`${play}${n ? "" : ""}`);
		await loaded;
		log("loaded", n);
		const stage = page.frameLocator("#stage");
		await expect(stage.locator(".pan").first()).toBeVisible();
		await expect(stage.locator(".warmup")).toHaveCount(0);
		await page.context().setOffline(true);
		log("offline");
		for (let i = 0; i < 3; i++) await stage.locator("body").press("ArrowRight");
		const photo = stage.getByRole("img", { name: "焚き火の写真" }).first();
		await expect(photo).toBeInViewport();
		for (let i = 0; i < 6; i++) {
			log(
				await photo.evaluate((img: HTMLImageElement) =>
					[img.naturalWidth, img.complete, document.readyState, img.isConnected].join(),
				),
			);
			await page.waitForTimeout(i * 50);
		}
		await page.context().setOffline(false);
	}
	expect("diag").toBe("");
	await page.context().setOffline(false);
});
