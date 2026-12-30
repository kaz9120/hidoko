import { describe, expect, test } from "bun:test";
import { mergeProgress } from "./handover";
import { applyAnswer, EMPTY_PROGRESS } from "./progress";

const NOW = 1_800_000_000_000;

describe("前の URL からの引き継ぎ", () => {
	test("移った先が空なら、前の成績がそのまま入る", () => {
		const old = applyAnswer(EMPTY_PROGRESS, "art-001", false, NOW);
		expect(mergeProgress(EMPTY_PROGRESS, old)).toEqual(old);
	});

	test("移った先で解いた成績は上書きせず、同じ日の数は足す", () => {
		const old = applyAnswer(
			applyAnswer(EMPTY_PROGRESS, "art-001", false, NOW),
			"art-002",
			true,
			NOW,
		);
		const current = applyAnswer(EMPTY_PROGRESS, "art-001", true, NOW + 1);
		const merged = mergeProgress(current, old);
		expect(merged.records["art-001"]).toEqual(current.records["art-001"]);
		expect(merged.records["art-002"]).toEqual(old.records["art-002"]);
		expect(Object.values(merged.days ?? {})).toEqual([{ seen: 3, correct: 2 }]);
	});

	test("壊れた値は捨てる", () => {
		const broken = {
			records: { "art-001": null, "art-002": { seen: "1" } },
			sessions: [null],
			bookmarks: [1],
			days: 3,
		};
		expect(mergeProgress(EMPTY_PROGRESS, broken)).toEqual({
			...EMPTY_PROGRESS,
			days: {},
		});
		expect(mergeProgress(EMPTY_PROGRESS, null)).toBe(EMPTY_PROGRESS);
	});
});
