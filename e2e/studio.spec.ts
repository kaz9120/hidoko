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
		page.getByRole("button", { name: "新しいスライド" }),
	).toBeVisible();
}

async function newArticle(page: Page) {
	await page.getByRole("link", { name: "記事", exact: true }).click();
	await page.getByRole("button", { name: "新しい記事" }).click();
}

/** リンクを知っている人に見せるようにして、その URL を返す */
async function share(page: Page) {
	await page.getByRole("button", { name: "共有", exact: true }).click();
	await page
		.getByRole("switch", { name: "リンクを知っている人が見られる" })
		.click();
	const open = page.getByRole("link", { name: "開く", exact: true });
	return (await open.getAttribute("href")) ?? "";
}

/** 作品の画面の、いま見ているスライドと、縮小版の並び */
const stageOf = (page: Page, title: string) =>
	page.frameLocator(`iframe[title="${title}"]`);
const stripOf = (page: Page) => page.frameLocator('iframe[title="一覧"]');

test("ログインして記事を書き、開き直しても残る", async ({ page }) => {
	const name = `薪の割り方 ${crypto.randomUUID()}`;
	await signIn(page);

	await newArticle(page);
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

	// 保存しないまま一覧へ戻っても、開き直すと続きから書ける
	await page.goto(`${ORIGINS.studio}/articles`);
	await page.getByRole("link", { name }).click();
	await body.fill("## 道具\n\n斧とくさびを使う。");
	await page.getByRole("link", { name: "記事", exact: true }).click();
	await page.getByRole("link", { name }).click();
	await expect(body).toHaveValue("## 道具\n\n斧とくさびを使う。");
	await page.getByRole("button", { name: "保存" }).click();
	await expect(page.getByText("保存しました")).toBeVisible();
	await page.getByRole("link", { name: "記事", exact: true }).click();
	await page.getByRole("link", { name }).click();
	await expect(page.getByRole("button", { name: "保存" })).toBeDisabled();
});

test("ログインが切れても、書きかけを持ったまま元の画面に戻る", async ({
	page,
}) => {
	const logIn = async () => {
		await fillSignIn(page);
		await page.getByRole("button", { name: "許可する" }).click();
	};
	await signIn(page);
	await newArticle(page);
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
	const url = await share(page);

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
	await expect(stageOf(page, "薪の話").getByText("undefined")).toHaveText(
		"undefined,undefined 5",
	);

	await page.goto(ORIGINS.studio);
	await page.getByRole("link", { name: "テーマ", exact: true }).click();
	await expect(page).toHaveURL(`${ORIGINS.studio}/themes`);
	await check(page, `${ORIGINS.studio}/themes`);
	await check(page, `${ORIGINS.studio}/works/${ids.theme}`);
	await page.goto(await share(page));
	await page.getByRole("link", { name: "テーマに足す" }).click();
	await expect(page.getByRole("link", { name: "テーマを開く" })).toBeVisible();
	await check(page, page.url());
});

/** 4 枚のスライドを、縮小版、キー、その場の再生、発表者ビューで送る */
async function flip(
	page: Page,
	url: string,
	writeTalk: (code: string) => Promise<void>,
) {
	const count = page.locator("output");
	const strip = stripOf(page);
	const view = (name: string) =>
		page.getByRole("button", { name, exact: true });
	await strip.getByRole("button", { name: /^3\. / }).click();
	await expect(count).toHaveText("3 / 4");
	await expect(
		stageOf(page, "薪の話").locator(".pan:not([aria-hidden=true])"),
	).toHaveText("three");

	// 縮小版を選んだあとも、枠の外と同じキーで動く
	await page.keyboard.press("ArrowUp");
	await expect(count).toHaveText("2 / 4");
	await page.keyboard.press("End");
	await expect(count).toHaveText("4 / 4");
	await page.keyboard.press("o");
	await expect(view("一覧")).toHaveAttribute("aria-pressed", "true");
	await strip.getByRole("button", { name: /^2\. / }).click();
	await expect(view("スライド")).toHaveAttribute("aria-pressed", "true");
	await page.keyboard.press("Control+k");
	await expect(page.getByRole("combobox", { name: "検索" })).toBeFocused();
	await page.keyboard.press("Escape");
	await expect(page.getByRole("dialog")).toHaveCount(0);

	// 読み直しても、同じスライドから始まる
	await page.reload();
	await expect(count).toHaveText("2 / 4");

	// その場で再生し、抜けると、送った先のスライドに戻る
	const isFull = () => page.evaluate(() => document.fullscreenElement !== null);
	await page.keyboard.press("f");
	await expect.poll(isFull).toBe(true);
	const show = page.frameLocator('iframe[src*="?play"]');
	await expect(show.locator(".pan:not([aria-hidden=true])")).toHaveText("two");
	await show.locator("body").press("ArrowRight");
	await expect(count).toHaveText("3 / 4");
	// 再生の途中で発表者ビューを開いても、客席にはスライドを出したままにする
	const opened = page.waitForEvent("popup");
	await show.locator("body").press("p");
	const presenter = await opened;
	// 窓を開いたときに画面いっぱいを解くかは、ブラウザの版で違う
	await page.evaluate(() => document.exitFullscreen().catch(() => {}));
	await expect.poll(isFull).toBe(false);
	await show.locator("body").press("f");
	await expect.poll(isFull).toBe(true);
	await show.locator("body").press("f");
	await expect(show.locator("body")).toHaveCount(0);

	// 発表者ビューは同じ所から始まり、どちらで送っても付いてくる
	await expect(presenter).toHaveURL(/#\/three\/0$/);
	await expect(
		presenter.frameLocator("#stage").locator(".pan").first(),
	).toBeVisible();
	await page.keyboard.press("ArrowUp");
	await expect(presenter).toHaveURL(/#\/two\/0$/);
	await presenter.frameLocator("#stage").locator("body").press("ArrowRight");
	await expect(count).toHaveText("3 / 4");

	// 続けて速く送っても、前の所へ引き戻されない
	for (const key of ["Home", "ArrowDown", "ArrowDown", "ArrowDown"]) {
		await page.keyboard.press(key);
	}
	await expect(presenter).toHaveURL(/#\/last\/0$/);
	await expect(count).toHaveText("4 / 4");

	// 発表している間に AI がそのスライドを消しても、発表は動かない
	await page.keyboard.press("ArrowUp");
	await expect(presenter).toHaveURL(/#\/three\/0$/);
	await writeTalk(TALK.replace('text("three"), ', ""));
	await expect(count).toHaveText("3 / 3");
	await expect(presenter).toHaveURL(/#\/three\/0$/);
	await page.keyboard.press("ArrowUp");
	await expect(presenter).toHaveURL(/#\/two\/0$/);
	// 前の版にしかないスライドへ移られても、近くから送れる
	await presenter.frameLocator("#stage").locator("body").press("ArrowRight");
	await expect(presenter).toHaveURL(/#\/three\/0$/);
	await page.keyboard.press("ArrowUp");
	await expect(count).toHaveText("1 / 3");
	await presenter.close();
	await writeTalk(TALK);
	await expect(count).toHaveText("1 / 4");

	await page.keyboard.press("Home");
	await expect(page).toHaveURL(url);
}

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
	const saved = async () => {
		const res = await page.request.get(
			`${ORIGINS.studio}/api/works/${id}/file?path=storyboard.md`,
		);
		return (await res.json()).body as string;
	};
	const twoNoted = BOARD.replace(
		"1. 斧",
		"1. 斧\n   > 斧の話\n   >\n   > それから、薪の話",
	);
	await expect.poll(saved).toBe(twoNoted);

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
	// 保存が終わる前にページを閉じようとすると、ブラウザが確かめる。ここでは終わるのを待つ
	await expect
		.poll(saved)
		.toBe(
			twoNoted
				.replace("火を見たい人", "薪を割る人")
				.replace("はじめの話", "焚き火の話"),
		);
	await check(page, url);
	await expect(note).toHaveValue("焚き火の話");
	await page.getByRole("button", { name: "絵コンテ" }).click();
	await expect(page.getByText("聴衆: 薪を割る人")).toBeVisible();
	await page.getByRole("button", { name: "スライド", exact: true }).click();

	await flip(page, url, async (code) => {
		const path = `${ORIGINS.studio}/api/works/${id}/file?path=talk.tsx`;
		const { updatedAt } = await (await page.request.get(path)).json();
		const res = await page.request.put(`${path}&base=${updatedAt}`, {
			data: code,
			headers: { "sec-fetch-site": "same-origin" },
		});
		expect(res.ok()).toBe(true);
	});

	const play = await page
		.getByRole("link", { name: "再生" })
		.getAttribute("href");
	// Playwright は route を使っている間、ブラウザのキャッシュを切る。すると読み終えた画像を
	// 取り直す、実際にはない状態になるので、fixtures.ts の仕掛けを外してから発表を開く
	await page.context().unrouteAll();
	await page.context().setExtraHTTPHeaders({});
	// 画像を最後まで読んでから、回線が切れたことにする
	const loaded = page.waitForEvent("requestfinished", (req) =>
		req.url().includes("/_deck/a/"),
	);
	await page.goto(play ?? "");
	await loaded;
	const stage = page.frameLocator("#stage");
	await expect(stage.locator(".pan").first()).toBeVisible();
	await expect(stage.locator(".warmup")).toHaveCount(0);
	await page.context().setOffline(true);
	for (let i = 0; i < 3; i++) await stage.locator("body").press("ArrowRight");
	const photo = stage.getByRole("img", { name: "焚き火の写真" }).first();
	await expect(photo).toBeInViewport();
	expect(
		await photo.evaluate((img: HTMLImageElement) => img.naturalWidth),
	).toBe(40);
	await page.context().setOffline(false);
});
