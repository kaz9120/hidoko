// 作者のスライドを並べるサイト。スライドはブランドスタジオの共有から映す。

import { TALKS } from "../apps/slides/workers/talks";
import { expect, ORIGINS, test } from "./fixtures";

const SLUG = TALKS[0]?.slug;

test("一覧から発表を開いて送れ、ページごとの URL でも開ける", async ({
	page,
}) => {
	for (const width of [1280, 360]) {
		await page.setViewportSize({ width, height: 740 });
		await page.goto(ORIGINS.slides);
		const overflow = await page.evaluate(
			() => document.documentElement.scrollWidth - window.innerWidth,
		);
		expect(overflow).toBe(0);
	}
	// 共有しているのは 1 本だけ
	await expect(page.locator(".talk")).toHaveCount(1);
	await page.getByRole("link", { name: "焚き火の話" }).click();

	const url = `${ORIGINS.slides}/${SLUG}/`;
	await expect(page).toHaveURL(url);
	await expect(page).toHaveTitle("焚き火の話");
	await expect(page.getByText("1 / 2")).toBeVisible();
	await expect(
		page.frameLocator("#stage").locator(".pan:not([aria-hidden=true])"),
	).toHaveText("火を起こす");
	await page.getByRole("button", { name: "次へ" }).click();
	await expect(page).toHaveURL(`${url}2/`);
	await page.reload();
	await expect(page.getByText("2 / 2")).toBeVisible();
});
