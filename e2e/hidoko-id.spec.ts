// ログインの画面で、押そうとしたものが逃げないこと。

import type { Page } from "@playwright/test";
import { expect, ORIGINS, started, test } from "./fixtures";

const signUpLink = (page: Page) =>
	page.getByRole("link", { name: "アカウントを作成" });

test("ログインの画面は、JavaScript が動き出してもボタンとリンクの位置が変わらない", async ({
	page,
	browser,
	contextOptions,
}) => {
	const url = `${ORIGINS["hidoko-id"]}/signin`;
	const still = await browser.newContext({
		...contextOptions,
		javaScriptEnabled: false,
	});
	const before = await still.newPage();
	await before.goto(url);
	const expected = await signUpLink(before).boundingBox();
	await still.close();

	await page.goto(url);
	await started(page);
	// 飾りの火の粉も読み終わるまで待つ
	await page.evaluate(() => customElements.whenDefined("takibi-embers").then());
	await expect(
		page.getByRole("button", { name: "パスキーでログイン" }),
	).toBeVisible();
	expect((await signUpLink(page).boundingBox())?.y).toBe(expected?.y);
});
