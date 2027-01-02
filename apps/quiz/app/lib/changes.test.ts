import { describe, expect, test } from "bun:test";
import {
	applyChange,
	EMPTY_STATE,
	parseChange,
	parseProgress,
	type SentChange,
} from "./changes";
import { dayKey } from "./exam";
import { applyAnswer, dueAt, EMPTY_PROGRESS, mergeProgress } from "./progress";

const NOW = 1_800_000_000_000;
const DAY = 24 * 60 * 60 * 1000;

describe("成績の足し合わせ", () => {
	const a = applyAnswer(EMPTY_PROGRESS, "art-001", false, NOW);
	const b = applyAnswer(
		applyAnswer(EMPTY_PROGRESS, "art-001", true, NOW + 1),
		"art-002",
		true,
		NOW + 1,
	);

	test("空の成績に足すと、そのまま入る", () => {
		expect(mergeProgress(EMPTY_PROGRESS, a)).toEqual(a);
	});

	test("どちらの端末で解いた分も残り、向きを変えても同じになる", () => {
		const merged = mergeProgress(a, b);
		expect(merged).toEqual(mergeProgress(b, a));
		expect(merged.records["art-001"]).toEqual({
			seen: 2,
			correct: 1,
			streak: 1,
			missed: true,
			first: false,
			lastAt: NOW + 1,
			day: dayKey(NOW + 1),
		});
		expect(merged.records["art-002"]).toEqual(b.records["art-002"]);
		expect(Object.values(merged.days ?? {})).toEqual([{ seen: 3, correct: 2 }]);
	});

	test("目標は、アカウントで決めたものを残す", () => {
		const goal = { target: 400, daily: 30, examDate: "2027-02-07" };
		const local = { ...goal, target: 350 };
		const change = {
			type: "import",
			progress: EMPTY_PROGRESS,
			goal: local,
		} as const;
		expect(applyChange({ ...EMPTY_STATE, goal }, change).goal).toEqual(goal);
		expect(applyChange(EMPTY_STATE, change).goal).toEqual(local);
	});
});

test("遅れて届いた古い解答は数だけ足し、復習の予定を戻さない", () => {
	const newer = applyAnswer(EMPTY_PROGRESS, "art-001", false, NOW);
	const late = applyAnswer(newer, "art-001", true, NOW - DAY);
	expect(late.records["art-001"].seen).toBe(2);
	expect(dueAt(late.records["art-001"])).toBe(dueAt(newer.records["art-001"]));
});

test("遅れて届いた不正解は、連続正解を途切れさせる", () => {
	const answers = [0, 1, 2, 4].reduce(
		(p, day) => applyAnswer(p, "art-001", true, NOW + day * DAY),
		EMPTY_PROGRESS,
	);
	const late = applyAnswer(answers, "art-001", false, NOW + 3 * DAY);
	expect(late.records["art-001"]).toMatchObject({
		streak: 1,
		missed: true,
		lastAt: NOW + 4 * DAY,
	});
});

describe("外から届いた値", () => {
	test("壊れた成績は、読める分だけを残す", () => {
		const record = { seen: 1, correct: 1, streak: 1, missed: false, lastAt: 1 };
		expect(
			parseProgress({
				records: {
					"art-001": null,
					"art-002": { seen: "1" },
					"art-003": record,
					"<b>": record,
				},
				sessions: [null, { at: 1, mode: "unknown", total: 1, correct: 1 }],
				bookmarks: [1, "art-001"],
				days: 3,
			}),
		).toEqual({
			records: { "art-003": record },
			sessions: [],
			bookmarks: ["art-001"],
			days: {},
		});
		expect(parseProgress(null)).toBe(EMPTY_PROGRESS);
		const proto = JSON.parse(
			`{"records":{"__proto__":${JSON.stringify(record)}}}`,
		);
		expect(Object.keys(parseProgress(proto).records)).toEqual([]);
	});

	test("形の合わない変更は読まない", () => {
		const answer = {
			id: "12345678",
			type: "answer",
			questionId: "art-001",
			correct: true,
			at: NOW,
			day: "2027-01-15",
		};
		expect(parseChange({ ...answer, extra: 1 })).toEqual(answer as never);
		for (const bad of [
			{ id: "x" },
			{ type: "unknown" },
			{ questionId: "../etc" },
			{ at: -1 },
			{ at: 1.5 },
			{ day: "today" },
			{ correct: 1 },
		]) {
			expect(parseChange({ ...answer, ...bad })).toBeUndefined();
		}
	});
});

test("思い出せなかったことが、サーバーにも端末にも同じに伝わる", () => {
	const answer = {
		id: "answer-1",
		type: "answer",
		questionId: "art-001",
		correct: true,
		at: NOW,
		day: "2027-01-02",
	};
	const sent = parseChange({ ...answer, recalled: false });
	expect(sent).toEqual({ ...answer, recalled: false } as typeof sent);
	const { progress } = applyChange(EMPTY_STATE, sent as SentChange);
	expect(progress.records["art-001"]).toMatchObject({
		correct: 1,
		missed: true,
		day: "2027-01-02",
	});
	expect(parseProgress(JSON.parse(JSON.stringify(progress)))).toEqual(progress);
	// 前の版の端末から届いた解答は、思い出せたものとして数える
	expect(parseChange(answer)).toEqual(answer as typeof sent);
});
