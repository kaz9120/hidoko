import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { DEFAULT_GOAL, examVerdict, forecast, type Goal } from "./coach";
import { EXAM } from "./exam";
import { EXAM_GENRE_IDS, GENRE_IDS } from "./genres";
import { applyAnswer, EMPTY_PROGRESS, firstTryCorrect } from "./progress";
import { QUESTION_INDEX } from "./question-index";

const NOW = new Date(2026, 11, 25, 9).getTime();
const flat = (n: number) =>
	Object.fromEntries(EXAM_GENRE_IDS.map((id) => [id, n])) as Goal["baseline"];

describe("予想得点", () => {
	test("解く前は、前回の成績と同じ点になる", () => {
		const goal = { ...DEFAULT_GOAL, baseline: flat(35) };
		expect(forecast(QUESTION_INDEX, EMPTY_PROGRESS, goal).total).toBeCloseTo(
			350,
		);
	});

	test("初めて解いた正誤だけを使い、復習で正解しても変わらない", () => {
		const q = QUESTION_INDEX[0];
		const once = applyAnswer(EMPTY_PROGRESS, q.id, false, NOW);
		const again = applyAnswer(once, q.id, true, NOW);
		const total = (p: typeof once) =>
			forecast(QUESTION_INDEX, p, DEFAULT_GOAL).total;
		expect(total(once)).toBeLessThan(total(EMPTY_PROGRESS));
		expect(total(again)).toBe(total(once));
	});

	test("領域ごとの目標を足すと、目標の点になる", () => {
		const goal = { ...DEFAULT_GOAL, target: 450, baseline: flat(34) };
		const { genres } = forecast(QUESTION_INDEX, EMPTY_PROGRESS, goal);
		expect(genres.reduce((sum, g) => sum + g.target, 0)).toBeCloseTo(450);
		for (const g of genres) expect(g.target).toBeLessThanOrEqual(50);
	});
});

describe("合否", () => {
	const results = (correctPerGenre: (i: number) => number) =>
		EXAM_GENRE_IDS.flatMap((genre, i) =>
			Array.from({ length: EXAM.perGenre }, (_, n) => ({
				genre,
				correct: n < correctPerGenre(i),
			})),
		);

	test("全体 350 点以上で、どの領域も 20 点以上なら合格", () => {
		expect(examVerdict(results(() => 35))).toEqual({ passed: true, short: [] });
		expect(examVerdict(results(() => 34))?.passed).toBe(false);
		expect(examVerdict(results((i) => (i === 0 ? 19 : 45)))).toEqual({
			passed: false,
			short: ["kotoba"],
		});
	});

	test("500 問でなければ決めない", () => {
		expect(examVerdict(results(() => 35).slice(0, 100))).toBeUndefined();
	});
});

test("初めての正誤がない古い記録も、次に間違えたことで変わらない", () => {
	const old = {
		...EMPTY_PROGRESS,
		records: {
			"kotoba-001": {
				seen: 1,
				correct: 1,
				streak: 1,
				missed: false,
				lastAt: 0,
			},
		},
	};
	const next = applyAnswer(old, "kotoba-001", false, NOW);
	expect(firstTryCorrect(next.records["kotoba-001"])).toBe(true);
});

for (const genre of GENRE_IDS) {
	test(`索引が、${genre} の問題データの順番、分野、難しさに合っている`, () => {
		const path = join(import.meta.dir, `../data/questions/${genre}.json`);
		const stored: { id: string; topic: string; level: number }[] = JSON.parse(
			readFileSync(path, "utf8"),
		);
		expect(
			QUESTION_INDEX.filter((q) => q.genre === genre).map(
				(q) => `${q.id}/${q.topic}/${q.level}`,
			),
		).toEqual(stored.map((q) => `${q.id}/${q.topic}/${q.level}`));
	});
}
