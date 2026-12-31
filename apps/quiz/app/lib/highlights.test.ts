import { describe, expect, test } from "bun:test";
import { fill } from "app-kit/copy";
import { getCopy } from "~/copy";
import { DEFAULT_GOAL } from "./coach";
import {
	correctRun,
	highlightsOf,
	isRunMilestone,
	isStreakMilestone,
} from "./highlights";
import { applyAnswer, EMPTY_PROGRESS, type Progress } from "./progress";

const copy = getCopy("ja");
const text = copy.highlights;
const DAY = 24 * 60 * 60 * 1000;
const NOW = new Date(2027, 0, 5, 12).getTime();
const goal = { ...DEFAULT_GOAL, daily: 10 };

/** daysAgo 日前に、id の問題を解く */
const answer = (p: Progress, id: string, correct: boolean, daysAgo = 0) =>
	applyAnswer(p, id, correct, NOW - daysAgo * DAY);

const kinds = (list: { kind: string }[]) => list.map((h) => h.kind);

describe("解き終えたときの知らせ", () => {
	const before = { day: "2027-01-05", seen: 0, covered: 0 };

	test("その日の最初に解いたときだけ、連続日数を知らせる", () => {
		let p = answer(EMPTY_PROGRESS, "a-001", true, 2);
		p = answer(p, "a-002", true, 1);
		p = answer(p, "a-003", true);
		const args = { copy, finishedAt: NOW, results: [], progress: p, goal };
		const [first] = highlightsOf({ ...args, before });
		expect(first).toMatchObject({
			kind: "streak",
			title: fill(text.streak, { days: 3 }),
			special: true,
		});
		expect(highlightsOf({ ...args, before: { ...before, seen: 1 } })).toEqual(
			[],
		);
	});

	test("日をまたいで解き終えたら、新しい日の分として数える", () => {
		let p = answer(EMPTY_PROGRESS, "a-001", true, 1);
		p = answer(p, "a-002", true);
		const list = highlightsOf({
			copy,
			before: { day: "2027-01-04", seen: 9, covered: 0 },
			finishedAt: NOW,
			results: [],
			progress: p,
			goal,
		});
		expect(list[0]).toMatchObject({
			title: fill(text.streak, { days: 2 }),
			special: false,
		});
	});

	test("目標と学習した数の節目は、越えた回だけ知らせる", () => {
		let p = EMPTY_PROGRESS;
		for (let i = 0; i < 50; i++) p = answer(p, `a-${i}`, true);
		const args = { copy, finishedAt: NOW, results: [], progress: p, goal };
		expect(
			kinds(
				highlightsOf({ ...args, before: { ...before, seen: 5, covered: 45 } }),
			),
		).toEqual(["goal", "covered"]);
		expect(
			highlightsOf({ ...args, before: { ...before, seen: 10, covered: 50 } }),
		).toEqual([]);
	});

	test("前に間違えた問題に正解した数を知らせる", () => {
		let p = answer(EMPTY_PROGRESS, "a-001", false, 3);
		p = answer(p, "a-001", true);
		p = answer(p, "a-002", true);
		const list = highlightsOf({
			copy,
			before: undefined,
			finishedAt: NOW,
			results: [
				{ questionId: "a-001", correct: true },
				{ questionId: "a-002", correct: true },
			],
			progress: p,
			goal,
		});
		expect(list.map((h) => h.title)).toEqual([
			fill(text.recovered, { count: 1 }),
		]);
	});

	test("全問正解は 5 問から", () => {
		const run = (n: number) =>
			kinds(
				highlightsOf({
					copy,
					before: undefined,
					finishedAt: NOW,
					results: Array.from({ length: n }, (_, i) => ({
						questionId: `a-${i}`,
						correct: true,
					})),
					progress: EMPTY_PROGRESS,
					goal,
				}),
			);
		expect(run(4)).toEqual([]);
		expect(run(5)).toEqual(["perfect"]);
	});
});

describe("節目", () => {
	test("続けて正解した数は、間違えると数え直す", () => {
		expect(correctRun([])).toBe(0);
		expect(correctRun([true, false, true, true, undefined])).toBe(2);
		expect(correctRun([true, false])).toBe(0);
	});

	test("続けた正解は 5 問と 10 問ごとに知らせる", () => {
		const runs = Array.from({ length: 31 }, (_, i) => i);
		expect(runs.filter(isRunMilestone)).toEqual([5, 10, 20, 30]);
	});

	test("100 日からは 100 日ごと", () => {
		const days = [0, 1, 3, 75, 80, 100, 150, 200];
		expect(days.filter(isStreakMilestone)).toEqual([3, 75, 100, 200]);
	});
});
