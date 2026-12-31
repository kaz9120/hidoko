import type { Progress } from "./progress";

const DAY = 24 * 60 * 60 * 1000;

/** 日付ごとの、解いた数。日付は 2026-12-25 の形 */
type Days = Progress["days"];

/** 日付の n 日後。日付だけを数えるので、端末の時刻のずれや夏時間に左右されない */
export const addDays = (day: string, n: number) =>
	new Date(Date.parse(day) + n * DAY).toISOString().slice(0, 10);

const isActive = (days: Days, day: string) => (days?.[day]?.seen ?? 0) > 0;

/** 1 問でも解いた日を、古い順に返す */
export const activeDays = (days: Days): string[] =>
	Object.keys(days ?? {})
		.filter((day) => isActive(days, day))
		.sort();

/** 続けて解いた日数。今日まだ解いていなければ、昨日までを数える */
export function currentStreak(days: Days, today: string): number {
	let day = isActive(days, today) ? today : addDays(today, -1);
	let count = 0;
	for (; isActive(days, day); day = addDays(day, -1)) count += 1;
	return count;
}

/** これまでで最も長く続いた日数 */
export function longestStreak(days: Days): number {
	let longest = 0;
	let run = 0;
	let prev: string | undefined;
	for (const day of activeDays(days)) {
		run = prev !== undefined && addDays(prev, 1) === day ? run + 1 : 1;
		longest = Math.max(longest, run);
		prev = day;
	}
	return longest;
}
