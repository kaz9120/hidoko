import type { Progress } from "./progress";
import { addDays } from "./streak";

const WEEKS = 12;
/** これより少ない週は、数問の結果で大きく振れるので出さない */
const MIN_PER_WEEK = 5;

export interface Week {
	/** 週の初めの日 */
	start: string;
	/** 0 が最も古い週、1 が今週 */
	position: number;
	rate: number;
}

/** 今日までの 7 日ごとの正答率。古い順 */
export const weeklyAccuracy = (days: Progress["days"], today: string): Week[] =>
	Array.from({ length: WEEKS }, (_, i) => {
		const start = addDays(today, -7 * (WEEKS - i) + 1);
		let seen = 0;
		let correct = 0;
		for (let d = 0; d < 7; d++) {
			const day = days?.[addDays(start, d)];
			seen += day?.seen ?? 0;
			correct += day?.correct ?? 0;
		}
		return { start, position: i / (WEEKS - 1), seen, rate: correct / seen };
	}).flatMap(({ seen, ...week }) => (seen < MIN_PER_WEEK ? [] : [week]));

/** 続けてこれだけ正解したら、覚えたとみなす */
const LEARNED_STREAK = 3;

/** 間違えたことのある問題が、どこまで身についたか */
export function memoryOf(records: Progress["records"]) {
	const memory = { learned: 0, almost: 0, notYet: 0 };
	for (const { missed, streak } of Object.values(records)) {
		if (!missed) continue;
		if (streak >= LEARNED_STREAK) memory.learned += 1;
		else if (streak > 0) memory.almost += 1;
		else memory.notYet += 1;
	}
	return memory;
}
