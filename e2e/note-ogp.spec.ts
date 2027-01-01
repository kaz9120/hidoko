// 題を入れて、カバー画像を保存する。

import { readFile } from "node:fs/promises";
import type { Page } from "@playwright/test";
import { expect, ORIGINS, started, test } from "./fixtures";

async function download(page: Page) {
	const [file] = await Promise.all([
		page.waitForEvent("download"),
		page.getByRole("button", { name: "PNG でダウンロード" }).click(),
	]);
	const png = await readFile(await file.path());
	return {
		width: png.readUInt32BE(16),
		height: png.readUInt32BE(20),
		png: png.toString("base64"),
	};
}

test("題を変えると画像も変わり、開き直しても書きかけが残る", async ({
	page,
}) => {
	await page.goto(ORIGINS["note-ogp"]);
	await started(page);
	const before = await download(page);
	expect(before).toMatchObject({ width: 2560, height: 1340 });
	// 何も描かれていない画像は、とても小さく縮む
	expect(before.png.length).toBeGreaterThan(20_000);

	const title = page.getByRole("textbox", { name: "タイトル" });
	await title.fill("薪の割り方");
	const after = await download(page);
	expect(after).toMatchObject({ width: 2560, height: 1340 });
	expect(after.png).not.toBe(before.png);

	await page.reload();
	await expect(title).toHaveValue("薪の割り方");
});

test("はじめて開いたときは今日の日付で、見本の古い日付を出さない", async ({
	page,
}) => {
	await page.clock.setFixedTime("2030-04-05T12:00:00+09:00");
	await page.goto(ORIGINS["note-ogp"]);
	await started(page);
	await expect(page.getByRole("textbox", { name: "日付" })).toHaveValue(
		"2030.4.5",
	);
	// 言語を替えても、自分で入れた題は残る
	await page.getByRole("textbox", { name: "タイトル" }).fill("薪の割り方");
	await page.getByRole("link", { name: "English" }).click();
	await expect(page.getByRole("textbox", { name: "Title" })).toHaveValue(
		"薪の割り方",
	);
});
