import type { Progress } from "./progress";
import { currentStreak } from "./streak";

/** 火がいちばん大きくなる連続日数 */
const FULL_DAYS = 30;

/**
 * 続けた日数から決める、ホームの焚き火の大きさ（0〜1）。
 * 始めの数日ほど大きく育つ。今日の分をまだ解いていない間は、少し小さくする。
 */
export function campfireLevel(days: Progress["days"], today: string): number {
	const streak = currentStreak(days, today);
	if (streak === 0) return 0;
	const grown = 0.5 + 0.5 * Math.min(1, Math.log(streak) / Math.log(FULL_DAYS));
	return (days?.[today]?.seen ?? 0) > 0 ? grown : grown * 0.72;
}
