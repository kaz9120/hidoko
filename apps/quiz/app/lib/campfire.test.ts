import { expect, test } from "bun:test";
import { campfireLevel } from "./campfire";
import { addDays } from "./streak";

const TODAY = "2026-12-31";
const daysAgo = (from: number, to: number) =>
	Object.fromEntries(
		Array.from({ length: to - from + 1 }, (_, i) => [
			addDays(TODAY, -(from + i)),
			{ seen: 10, correct: 8 },
		]),
	);

test("解いていないときと、途切れたあとは、火がない", () => {
	expect(campfireLevel(undefined, TODAY)).toBe(0);
	expect(campfireLevel(daysAgo(2, 9), TODAY)).toBe(0);
});

test("続けるほど大きくなり、30 日でいちばん大きくなる", () => {
	const levels = [1, 3, 12, 30].map((n) =>
		campfireLevel(daysAgo(0, n - 1), TODAY),
	);
	expect(levels).toEqual([...levels].sort((a, b) => a - b));
	expect(levels[0]).toBe(0.5);
	expect(levels[3]).toBe(1);
	expect(campfireLevel(daysAgo(0, 99), TODAY)).toBe(1);
});

test("今日の分を解くと、火が大きくなる", () => {
	expect(campfireLevel(daysAgo(1, 5), TODAY)).toBeLessThan(
		campfireLevel(daysAgo(0, 5), TODAY),
	);
});
