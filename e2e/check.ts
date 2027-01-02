import type { Page } from "@playwright/test";
import { expect, started } from "./fixtures";

const SIZES = [
	{ width: 360, height: 740 },
	{ width: 1280, height: 800 },
];

const withoutSlash = (url: string) => url.replace(/\/$/, "");

/** 横にはみ出さずに開くこと。思わぬ画面へ飛ばされたら失敗にする */
export async function check(page: Page, url: string, opens = url) {
	const isOpen = (at: URL) => withoutSlash(at.href) === withoutSlash(opens);
	for (const size of SIZES) {
		await page.setViewportSize(size);
		await page.goto(url);
		await started(page);
		await expect(page).toHaveURL(isOpen);
		await expect(page.getByRole("heading").first()).toBeVisible();
		const overflow = await page.evaluate(
			() => document.documentElement.scrollWidth - window.innerWidth,
		);
		expect(overflow, `${url} が ${size.width}px で横にはみ出す`).toBe(0);
		await expect(page).toHaveURL(isOpen);
	}
}
