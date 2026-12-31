import { expect, test } from "bun:test";
import { memoryOf, weeklyAccuracy } from "./stats";

const TODAY = "2026-12-31";

test("今日までの 7 日ごとに正答率を出し、少なすぎる週は飛ばす", () => {
	const weeks = weeklyAccuracy(
		{
			"2026-12-31": { seen: 6, correct: 3 },
			"2026-12-25": { seen: 4, correct: 4 },
			// 1 週前は 4 問だけ
			"2026-12-24": { seen: 4, correct: 4 },
			"2026-12-17": { seen: 10, correct: 5 },
			// 12 週より前
			"2026-10-08": { seen: 10, correct: 5 },
		},
		TODAY,
	);
	expect(weeks).toEqual([
		{ start: "2026-12-11", position: 9 / 11, rate: 0.5 },
		{ start: "2026-12-25", position: 1, rate: 0.7 },
	]);
	expect(weeklyAccuracy(undefined, TODAY)).toEqual([]);
});

test("間違えたことのある問題だけを、続けて正解した回数で分ける", () => {
	const record = (missed: boolean, streak: number) => ({
		seen: 1,
		correct: 1,
		streak,
		missed,
		lastAt: 0,
	});
	expect(
		memoryOf({
			a: record(false, 5),
			b: record(true, 0),
			c: record(true, 1),
			d: record(true, 2),
			e: record(true, 3),
		}),
	).toEqual({ learned: 1, almost: 2, notYet: 1 });
});
