// 書いた記事が残ることと、共有したスライドのコードが閉じ込められていること。

import type { Page } from "@playwright/test";
import { fillSignIn } from "./account";
import { check } from "./check";
import { expect, ORIGINS, test } from "./fixtures";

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
	context,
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

	await context.clearCookies();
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
	await context.clearCookies();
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
