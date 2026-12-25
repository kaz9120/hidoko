import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
	DEFAULT_GOAL,
	examVerdict,
	forecast,
	type Goal,
	parseBaseline,
	selectPlan,
} from "./coach";
import { daysUntil, EXAM } from "./exam";
import { EXAM_GENRE_IDS, GENRE_IDS, isExamGenreId } from "./genres";
import { applyAnswer, EMPTY_PROGRESS, firstTryCorrect } from "./progress";
import { QUESTION_INDEX } from "./question-index";

const DAY = 24 * 60 * 60 * 1000;
const NOW = new Date(2026, 11, 25, 9).getTime();
const flat = (n: number) =>
	parseBaseline(EXAM_GENRE_IDS.map(() => n).join(",")) as Goal["baseline"];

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

describe("今日の学習", () => {
	test("頼んだ数を、重複なしで選ぶ", () => {
		const picked = selectPlan(
			20,
			QUESTION_INDEX,
			EMPTY_PROGRESS,
			DEFAULT_GOAL,
			NOW,
		);
		expect(new Set(picked.map((q) => q.id)).size).toBe(20);
		expect(picked.filter((q) => !isExamGenreId(q.genre))).toHaveLength(4);
	});

	test("時期の来た復習を入れるが、4 割までにとどめる", () => {
		const progress = QUESTION_INDEX.slice(0, 100).reduce(
			(p, q) => applyAnswer(p, q.id, false, NOW - DAY),
			EMPTY_PROGRESS,
		);
		const picked = selectPlan(20, QUESTION_INDEX, progress, DEFAULT_GOAL, NOW);
		expect(picked.filter((q) => progress.records[q.id])).toHaveLength(8);
	});

	test("すべて解いたあとでも選べる", () => {
		const progress = QUESTION_INDEX.reduce(
			(p, q) => applyAnswer(p, q.id, true, NOW),
			EMPTY_PROGRESS,
		);
		expect(
			selectPlan(20, QUESTION_INDEX, progress, DEFAULT_GOAL, NOW),
		).toHaveLength(20);
	});

	test("点の低い領域の問題を多く出す", () => {
		const baseline = { ...flat(45), science: 10 } as Goal["baseline"];
		const picked = selectPlan(
			100,
			QUESTION_INDEX,
			EMPTY_PROGRESS,
			{ ...DEFAULT_GOAL, baseline },
			NOW,
		);
		expect(picked.filter((q) => q.genre === "science").length).toBeGreaterThan(
			20,
		);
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

test("試験までの日数", () => {
	expect(daysUntil("2027-02-07", NOW)).toBe(44);
	expect(daysUntil("2026-12-25", NOW)).toBe(0);
});

test("成績の書き方が違うときは読まない", () => {
	expect(parseBaseline("1,2,3")).toBeUndefined();
	expect(parseBaseline("51,1,1,1,1,1,1,1,1,1")).toBeUndefined();
	expect(parseBaseline("a,1,1,1,1,1,1,1,1,1")).toBeUndefined();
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

test("空欄を 0 点として読まない", () => {
	expect(parseBaseline("36,,27,30,30,30,30,30,30,30")).toBeUndefined();
	expect(parseBaseline("0,1,1,1,1,1,1,1,1,1")?.kotoba).toBe(0);
});

test("前回が満点でも、問題データの先頭に偏らない", () => {
	const baseline = parseBaseline(EXAM_GENRE_IDS.map(() => 50).join(","));
	const picked = selectPlan(
		20,
		QUESTION_INDEX,
		EMPTY_PROGRESS,
		{ ...DEFAULT_GOAL, baseline },
		NOW,
	);
	const head = new Set(QUESTION_INDEX.slice(0, 20).map((q) => q.id));
	expect(picked.filter((q) => head.has(q.id)).length).toBeLessThan(5);
});

for (const genre of GENRE_IDS) {
	test(`索引が、${genre} の問題データの順番と分野に合っている`, () => {
		const path = join(import.meta.dir, `../data/questions/${genre}.json`);
		const stored: { id: string; topic: string }[] = JSON.parse(
			readFileSync(path, "utf8"),
		);
		expect(
			QUESTION_INDEX.filter((q) => q.genre === genre).map(
				(q) => `${q.id}/${q.topic}`,
			),
		).toEqual(stored.map((q) => `${q.id}/${q.topic}`));
	});
}
