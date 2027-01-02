// 解いた成績が、端末にもアカウントにも残ること。

import type { Page } from "@playwright/test";
import { fillSignIn, signUp } from "./account";
import { expect, expireLogin, ORIGINS, test } from "./fixtures";

const main = (page: Page) => page.getByRole("main");
/** 全体の正答率 */
const expectTotal = (page: Page, rate: string) =>
	expect(main(page).getByRole("button", { name: /^すべて/ })).toHaveText(
		`すべて${rate}`,
	);

/** おまかせの 10 問を解き、正解した数を返す */
async function solve(page: Page) {
	await page.goto(ORIGINS.quiz);
	await main(page).getByRole("button", { name: "おまかせ10問" }).click();
	let correct = 0;
	for (let i = 1; i <= 10; i++) {
		await expect(
			main(page).getByRole("heading", { level: 1, name: `${i}問目` }),
		).toBeAttached();
		await main(page)
			.getByRole("listitem")
			.getByRole("button")
			.nth(i % 4)
			.click();
		const wrong = main(page).getByText("不正解", { exact: true });
		const next = page.getByRole("button", {
			name: i < 10 ? "次の問題へ" : "結果を見る",
		});
		await expect(next).toBeVisible();
		if (!(await wrong.isVisible())) correct++;
		await next.click();
	}
	return correct;
}

const openStats = async (page: Page) => {
	await page.goto(`${ORIGINS.quiz}/stats`);
	// 端末の成績を読んだあとに出る。先に出した HTML には、いつも成績がない
	await expect(page.getByRole("img", { name: /^この30週間/ })).toBeVisible();
};

test("10 問解くと結果が出て、開き直しても成績が残る", async ({ page }) => {
	const correct = await solve(page);
	const score = main(page).getByText(`${correct}/10問正解`, { exact: true });
	await expect(score).toBeVisible();
	await page.reload();
	await expect(score).toBeVisible();

	await openStats(page);
	await expect(main(page)).toContainText("これまでの学習日数1日");
	await expectTotal(page, `${correct * 10}%`);
});

test("途中で閉じても、続きから解ける", async ({ page }) => {
	await page.goto(ORIGINS.quiz);
	await main(page).getByRole("button", { name: "おまかせ10問" }).click();
	await main(page).getByRole("listitem").getByRole("button").first().click();
	await page.getByRole("button", { name: "次の問題へ" }).click();
	const question = main(page).getByRole("heading", { level: 2 });
	const second = await question.textContent();
	await page.goto(`${ORIGINS.quiz}/quiz`);
	await expect(question).toHaveText(second ?? "");
});

test("一度解いた問題は、選択肢を開いてから選ぶ", async ({ page }) => {
	await page.addInitScript(() => {
		const lastAt = Date.now() - 24 * 60 * 60 * 1000;
		const record = { seen: 1, correct: 0, streak: 0, missed: true, lastAt };
		localStorage.setItem(
			"hidoko-shinra:progress:v1",
			JSON.stringify({
				records: { "geo-history-001": record },
				sessions: [],
				bookmarks: [],
			}),
		);
	});
	await page.goto(ORIGINS.quiz);
	await main(page).getByRole("button", { name: /^復習/ }).click();
	const options = main(page).getByRole("listitem").getByRole("button");
	const open = main(page).getByRole("button", { name: "思い出したら開く" });
	await expect(open).toBeVisible();
	await expect(options).toHaveCount(0);
	// 2 度押ししても、出てきた選択肢を選んだことにしない
	await open.dblclick();
	await expect(options).toHaveCount(4);
	await options.filter({ hasText: "奈良県" }).click();
	await expect(
		main(page).getByText("正解", { exact: true }).last(),
	).toBeVisible();
});

test("思い出せなかった問題は、選択肢から正解しても、翌日の復習に残る", async ({
	page,
}) => {
	await page.goto(ORIGINS.quiz);
	await page.evaluate(() => {
		const lastAt = Date.now() - 9 * 24 * 60 * 60 * 1000;
		const record = { seen: 4, correct: 3, streak: 3, missed: true, lastAt };
		localStorage.setItem(
			"hidoko-shinra:progress:v1",
			JSON.stringify({
				records: { "geo-history-001": record },
				sessions: [],
				bookmarks: [],
			}),
		);
	});
	await page.reload();
	await main(page).getByRole("button", { name: /^復習/ }).click();
	// 2 度押ししても、同じ場所に出る「わからない」を選んだことにしない
	await page.getByRole("button", { name: "思い出せない" }).dblclick();
	// 閉じて開き直しても、思い出せなかったことは残る
	await page.reload();
	await main(page)
		.getByRole("listitem")
		.getByRole("button", { name: "奈良県" })
		.click();
	await page.getByRole("button", { name: "結果を見る" }).click();
	await expect(main(page).getByText("1/1問正解")).toBeVisible();
	await page.goto(`${ORIGINS.quiz}/review`);
	await expect(main(page)).toContainText("次の復習は1日後");
});

test("最初の版が端末に残した成績を、今の画面で開ける", async ({ page }) => {
	const at = Date.now() - 24 * 60 * 60 * 1000;
	await page.addInitScript((lastAt) => {
		const record = { seen: 2, correct: 1, streak: 1, missed: true, lastAt };
		localStorage.setItem(
			"hidoko-shinra:progress:v1",
			JSON.stringify({
				records: { "art-001": record, "art-002": record },
				sessions: [{ at: lastAt, mode: "plan", total: 10, correct: 7 }],
				bookmarks: ["art-001"],
			}),
		);
	}, at);
	await openStats(page);
	await expectTotal(page, "50%");
	for (const path of ["/", "/review", "/report"]) {
		await page.goto(ORIGINS.quiz + path);
		await expect(main(page).getByRole("heading").first()).toBeVisible();
	}
});

test("ログインする前に解いた成績が、別の端末にも出る。ログアウトすると端末から消える", async ({
	page,
	newDevice,
}) => {
	test.slow();
	const correct = await solve(page);
	const account = await signUp(page);

	const logIn = async (on: Page) => {
		const synced = on.waitForResponse(
			(res) => res.url().endsWith("/api/sync") && res.ok(),
		);
		await on.goto(`${ORIGINS.quiz}/account`);
		await on.getByRole("link", { name: "ログインする" }).click();
		await fillSignIn(on, account);
		await on.getByRole("button", { name: "許可する" }).click();
		await on.waitForURL(`${ORIGINS.quiz}/account*`);
		await expect(main(on)).toContainText(account.email);
		await synced;
	};
	await logIn(page);

	const phone = await (await newDevice()).newPage();
	await logIn(phone);
	await openStats(phone);
	await expectTotal(phone, `${correct * 10}%`);

	await phone.goto(`${ORIGINS.quiz}/account`);
	await phone.getByRole("button", { name: "ログアウト" }).click();
	await expect(phone.getByRole("link", { name: "ログインする" })).toBeVisible();
	await openStats(phone);
	await expectTotal(phone, "—");

	await openStats(page);
	await expectTotal(page, `${correct * 10}%`);
});

test("途中で新しく登録しても始めた画面に戻り、切れたあとは開いていた画面に戻る", async ({
	page,
}) => {
	const allow = () => page.getByRole("button", { name: "許可する" }).click();
	await page.goto(`${ORIGINS.quiz}/account`);
	await page.getByRole("link", { name: "ログインする" }).click();
	const account = await signUp(page, () =>
		page.getByRole("link", { name: "アカウントを作成" }).click(),
	);
	// メールのリンクから続けたので、URL には戻り先が残っていない
	expect(page.url()).not.toContain("return_to");
	await fillSignIn(page, account);
	await allow();
	await page.waitForURL(`${ORIGINS.quiz}/account`);
	await expect(main(page)).toContainText(account.email);

	await expireLogin(page);
	await openStats(page);
	await page.getByRole("link", { name: "ログイン", exact: true }).click();
	await fillSignIn(page, account);
	await allow();
	await page.waitForURL(/\/stats\/?$/);
	await expect(page.getByText("ログインしました")).toBeVisible();
	await expect(
		page.getByRole("link", { name: "アカウント", exact: true }),
	).toBeVisible();
});
