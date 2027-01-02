// アカウントの画面の操作。ログインの要るアプリの検査から使う。

import type { Page } from "@playwright/test";
import { expect, MEMBER, ORIGINS, started } from "./fixtures";

interface Account {
	email: string;
	password: string;
}

/** 開いているログインの画面に入力する */
export async function fillSignIn(
	page: Page,
	{ email, password }: Account = MEMBER,
) {
	await page.waitForURL(/\/signin/);
	await started(page);
	await page.getByRole("textbox", { name: "メールアドレス" }).fill(email);
	await page.getByRole("textbox", { name: "パスワード" }).fill(password);
	await page.getByRole("button", { name: "ログイン", exact: true }).click();
}

export async function signIn(page: Page) {
	await page.goto(`${ORIGINS["hidoko-id"]}/signin`);
	await fillSignIn(page);
	await expect(page).toHaveURL(/\/account/);
}

/** 新しいアカウントを作り、メールのリンクを開くところまで進める */
export async function signUp(
	page: Page,
	open: () => Promise<unknown> = () =>
		page.goto(`${ORIGINS["hidoko-id"]}/signup`),
): Promise<Account> {
	const account = {
		email: `${crypto.randomUUID()}@example.com`,
		password: "correct horse 1",
	};
	await open();
	await page.waitForURL(/\/signup/);
	await started(page);
	await page
		.getByRole("textbox", { name: "メールアドレス" })
		.fill(account.email);
	await page
		.getByRole("textbox", { name: "パスワード" })
		.fill(account.password);
	await page.getByRole("checkbox").check();
	await page.getByRole("button", { name: "アカウントを作成" }).click();
	// 手元ではメールを送らず、届くはずのリンクを画面に出す
	await page.getByRole("link", { name: /DEV ONLY/ }).click();
	await expect(page.getByText("メールアドレスを確認しました。")).toBeVisible();
	return account;
}
