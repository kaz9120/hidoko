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
import { check } from "./check";
import { expect, ORIGINS, test } from "./fixtures";

interface Route {
	path?: string;
	children?: Route[];
}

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

/** ほかの画面へ移すだけの URL */
const MOVED: Record<string, string> = {
	"quiz /report": "/stats",
	"quiz /en/report": "/en/stats",
	"hidoko-id /": "/signin",
	"hidoko-id /account/profile": "/account",
	"hidoko-id /account/passkeys": "/account/credentials",
};

const PUBLIC = { homepage, "note-ogp": noteOgp, quiz, snapcrop };

for (const [app, routes] of Object.entries(PUBLIC)) {
	for (const path of pathsOf(routes)) {
		test(`${app} ${path}`, async ({ page }) => {
			const origin = ORIGINS[app as keyof typeof PUBLIC];
			const to = MOVED[`${app} ${path}`];
			await check(page, origin + path, to && origin + to);
			await expect(page.locator("html")).toHaveAttribute(
				"lang",
				/^\/en(\/|$)/.test(path) ? "en" : "ja",
			);
		});
	}
}

// 配ったリンクは直せないので、前に配った形のまま読めることも兼ねる
const SHARED = [
	["通知表", "/report?g=5544332211&p=70&t=all", "自分の通知表を作る"],
	["挑戦状", "/challenge?q=001002003004005&s=3", "同じ5問に挑戦する"],
];
for (const [name, path, button] of SHARED) {
	test(`quiz 届いた${name}`, async ({ page }) => {
		await check(page, ORIGINS.quiz + path);
		await expect(page.getByRole("button", { name: button })).toBeVisible();
	});
}

// 同意の画面は、アプリから来たときだけ開ける（login.spec.ts で確かめる）
const accountPaths = pathsOf(account).filter((p) => p !== "/oauth/authorize");
const isPrivate = (path: string) => path.startsWith("/account");

/** メールのリンクなどから開く画面は、これがないと別の画面になる */
const QUERY: Record<string, string> = {
	"/verify-email": "?email=a@example.com",
	"/verify-email/password": "?token=a",
	"/reset/sent": "?email=a@example.com",
	"/reset/new": "?token=a",
};

const checkAccount = (page: Page, path: string) => {
	const origin = ORIGINS["hidoko-id"];
	const to = MOVED[`hidoko-id ${path}`];
	return check(page, origin + path + (QUERY[path] ?? ""), to && origin + to);
};

for (const path of accountPaths.filter((p) => !isPrivate(p))) {
	test(`hidoko-id ${path}`, async ({ page }) => {
		await checkAccount(page, path);
		if (QUERY[path]?.startsWith("?token")) {
			await expect(
				page.getByRole("textbox", { name: "パスワード" }).first(),
			).toBeVisible();
		}
	});
}

test("hidoko-id のログイン後の画面", async ({ page }) => {
	await signIn(page);
	for (const path of accountPaths.filter(isPrivate)) {
		await checkAccount(page, path);
	}
});

// 作品と、ない URL の画面は studio.spec.ts で確かめる
const studioPaths = pathsOf(studio).filter((p) => !/[:*]/.test(p));

test("studio のログイン後の画面", async ({ page }) => {
	await page.goto(ORIGINS.studio);
	await page.getByRole("link", { name: "ログイン" }).click();
	await fillSignIn(page);
	await page.getByRole("button", { name: "許可する" }).click();
	await page.waitForURL(`${ORIGINS.studio}/**`);
	for (const path of studioPaths) await check(page, ORIGINS.studio + path);
});
