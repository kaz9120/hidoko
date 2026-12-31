import { describe, expect, test } from "bun:test";
import { parseAnswerStat, versionOf } from "./answer-stats";
import { QUESTION_INDEX } from "./question-index";
import { loadQuestions } from "./questions";

describe("問題の版", () => {
	const q = { question: "問い", answer: "ア", distractors: ["イ", "ウ", "エ"] };

	test("設問か選択肢を直すと変わり、誤答の順では変わらない", () => {
		const version = versionOf(q);
		expect(versionOf({ ...q, question: "直した問い" })).not.toBe(version);
		expect(versionOf({ ...q, distractors: ["イ", "ウ", "オ"] })).not.toBe(
			version,
		);
		expect(versionOf({ ...q, distractors: ["エ", "ウ", "イ"] })).toBe(version);
	});

	test("収録しているすべての問題を、サーバーが受け取れる", async () => {
		const questions = await loadQuestions(QUESTION_INDEX.map((m) => m.id));
		for (const question of questions) {
			const stat = {
				id: question.id,
				version: versionOf(question),
				correct: true,
				first: true,
			};
			expect(parseAnswerStat(stat)).toEqual(stat);
		}
	});
});
