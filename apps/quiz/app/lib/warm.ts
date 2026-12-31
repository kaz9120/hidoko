import { missedQuestions } from "./missed";
import { idle, preloadText } from "./preload";
import { loadedQuestion } from "./questions";
import { progressStore } from "./store";

const PAGES = [
	() => import("~/routes/quiz"),
	() => import("~/routes/home"),
	() => import("~/routes/train"),
	() => import("~/routes/review"),
	() => import("~/routes/stats"),
	() => import("~/routes/account"),
];

/** 初めて開く画面でも一拍置かずに出るよう、手の空いたときに部品を動かしておく */
export async function warmPages(): Promise<void> {
	for (const load of PAGES) {
		await idle();
		await load();
	}
}

/** 復習の一覧で、開いてすぐ見える分の書体を読ませておく。問題を読み終えてから呼ぶ */
export async function warmReview(): Promise<void> {
	await idle();
	const first = missedQuestions(progressStore.get().records)
		.slice(0, 10)
		.flatMap(({ id }) => loadedQuestion(id) ?? []);
	preloadText(first.map((q) => q.question).join(""));
	preloadText(first.map((q) => q.answer).join(""), 700);
}
