// 書いた記事が残ること。

import { fillSignIn } from "./account";
import { check } from "./check";
import { expect, ORIGINS, test } from "./fixtures";

test("ログインして記事を書き、開き直しても残る", async ({ page }) => {
	const name = `薪の割り方 ${crypto.randomUUID()}`;
	await page.goto(ORIGINS.studio);
	await page.getByRole("link", { name: "ログイン" }).click();
	await fillSignIn(page);
	await page.getByRole("button", { name: "許可する" }).click();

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
