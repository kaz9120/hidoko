// 全アプリの全画面が、エラーなしで開き、スマートフォンでもパソコンでも横にはみ出さないこと。
// 画面の一覧は各アプリの routes.ts から作るので、画面を足せば検査も増える。

import type { Page } from "@playwright/test";
import account from "../apps/hidoko-id/app/routes";
import homepage from "../apps/homepage/app/routes";
import noteOgp from "../apps/note-ogp/app/routes";
import quiz from "../apps/quiz/app/routes";
import snapcrop from "../apps/snapcrop/app/routes";
import studio from "../apps/studio/app/routes";
import { fillSignIn, signIn } from "./account";
import { expect, ORIGINS, test } from "./fixtures";

interface Route {
	path?: string;
	children?: Route[];
}

const SIZES = [
	{ width: 360, height: 740 },
	{ width: 1280, height: 800 },
];

/** 省ける言語の部分は、"/privacy" と "/en/privacy" のように両方の画面にする */
function pathsOf(routes: Route[], parent = ""): string[] {
	return routes.flatMap((route) => {
		const path = route.path ? `${parent}/${route.path}` : parent;
		if (route.children) return pathsOf(route.children, path);
		// 同じ HTML を別の URL で見せるための /ja は、利用者には見えない
		const full = path.replace("/ja?", "");
		return full.includes("/en?")
			? [full.replace("/en?", "") || "/", full.replace("/en?", "/en")]
			: [full || "/"];
	});
}

async function check(page: Page, url: string) {
	for (const size of SIZES) {
		await page.setViewportSize(size);
		await page.goto(url);
		await expect(page.getByRole("heading").first()).toBeVisible();
		const overflow = await page.evaluate(
			() => document.documentElement.scrollWidth - window.innerWidth,
		);
		expect(overflow, `${url} が ${size.width}px で横にはみ出す`).toBe(0);
	}
}

const PUBLIC = { homepage, "note-ogp": noteOgp, quiz, snapcrop };

for (const [app, routes] of Object.entries(PUBLIC)) {
	for (const path of pathsOf(routes)) {
		test(`${app} ${path}`, async ({ page }) => {
			await check(page, ORIGINS[app as keyof typeof PUBLIC] + path);
			await expect(page.locator("html")).toHaveAttribute(
				"lang",
				/^\/en(\/|$)/.test(path) ? "en" : "ja",
			);
		});
	}
}

// 同意の画面は、アプリから来たときだけ開ける（login.spec.ts で確かめる）
const accountPaths = pathsOf(account).filter((p) => p !== "/oauth/authorize");
const isPrivate = (path: string) => path.startsWith("/account");

for (const path of accountPaths.filter((p) => !isPrivate(p))) {
	test(`hidoko-id ${path}`, async ({ page }) => {
		await check(page, ORIGINS["hidoko-id"] + path);
	});
}

test("hidoko-id のログイン後の画面", async ({ page }) => {
	await signIn(page);
	for (const path of accountPaths.filter(isPrivate)) {
		await check(page, ORIGINS["hidoko-id"] + path);
		expect(new URL(page.url()).pathname).toMatch(/^\/account/);
	}
});

// 作品の画面は studio.spec.ts で確かめる
const studioPaths = pathsOf(studio).filter((p) => !/[:*]/.test(p));

test("studio のログイン後の画面", async ({ page }) => {
	await page.goto(ORIGINS.studio);
	await page.getByRole("link", { name: "ログイン" }).click();
	await fillSignIn(page);
	await page.getByRole("button", { name: "許可する" }).click();
	await page.waitForURL(`${ORIGINS.studio}/**`);
	for (const path of studioPaths) await check(page, ORIGINS.studio + path);
});
