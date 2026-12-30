import { describe, expect, test } from "bun:test";
import { activeDays, currentStreak, longestStreak } from "./streak";

const daysOf = (...keys: string[]) =>
	Object.fromEntries(keys.map((key) => [key, { seen: 1, correct: 0 }]));

describe("連続日数", () => {
	test("記録がなければ 0", () => {
		expect(currentStreak(undefined, "2027-01-01")).toBe(0);
		expect(longestStreak(undefined)).toBe(0);
	});

	test("年をまたいで数える", () => {
		const days = daysOf("2026-12-30", "2026-12-31", "2027-01-01");
		expect(currentStreak(days, "2027-01-01")).toBe(3);
	});

	test("今日まだ解いていなければ昨日までを数え、1 日空くと 0 に戻る", () => {
		const days = daysOf("2026-12-29", "2026-12-30");
		expect(currentStreak(days, "2026-12-31")).toBe(2);
		expect(currentStreak(days, "2027-01-01")).toBe(0);
	});

	test("最長は、途切れたあとも残る", () => {
		const days = daysOf("2026-12-01", "2026-12-02", "2026-12-03", "2026-12-10");
		expect(longestStreak(days)).toBe(3);
		expect(currentStreak(days, "2026-12-10")).toBe(1);
	});

	test("解いた数が 0 の日は数えない", () => {
		const days = {
			...daysOf("2026-12-01"),
			"2026-12-02": { seen: 0, correct: 0 },
		};
		expect(activeDays(days)).toEqual(["2026-12-01"]);
	});
});
