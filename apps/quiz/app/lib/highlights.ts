import { fill } from "app-kit/copy";
import type { Copy } from "~/copy";
import type { Goal } from "./coach";
import { dayKey } from "./exam";
import type { Progress } from "./progress";
import type { SessionStart } from "./quiz";
import { activeDays, currentStreak, longestStreak } from "./streak";

/** 続けて解いた日数の節目。100 日からは 100 日ごと */
const STREAK_MILESTONES = [3, 7, 14, 21, 30, 50, 75];

/** 学習した問題の数の節目。500 問からは 500 問ごと */
const COVERED_MILESTONES = [50, 100, 250];

/** 全問正解を取り上げる、最も少ない問題の数 */
const PERFECT_MIN = 5;

export const isStreakMilestone = (days: number) =>
	STREAK_MILESTONES.includes(days) || (days > 0 && days % 100 === 0);

/** 次の節目の日数 */
export const nextStreakMilestone = (days: number) =>
	STREAK_MILESTONES.find((m) => m > days) ?? (Math.floor(days / 100) + 1) * 100;

/** before から after の間に越えた節目のうち、最も大きいもの */
function crossedCovered(before: number, after: number) {
	const crossed = [...COVERED_MILESTONES, Math.floor(after / 500) * 500].filter(
		(m) => before < m && m <= after,
	);
	return crossed.length > 0 ? Math.max(...crossed) : undefined;
}

/** 出題の中で続けて正解している数。最後に答えた問題から数える */
export function correctRun(results: (boolean | undefined)[]): number {
	const answered = results.filter((r) => r !== undefined);
	const lastMiss = answered.lastIndexOf(false);
	return answered.length - 1 - lastMiss;
}

/** 続けて正解したことを知らせる数。5 問と、10 問ごと。毎回は知らせない */
export const isRunMilestone = (run: number) =>
	run === 5 || (run > 0 && run % 10 === 0);

export interface Highlight {
	kind: "streak" | "goal" | "covered" | "perfect" | "recovered";
	title: string;
	note?: string;
	/** めったに来ない節目。火の粉を散らして祝う */
	special: boolean;
}

/** 解き終えたときに知らせる、続けた成果。伝えることがなければ空 */
export function highlightsOf({
	copy,
	before,
	finishedAt,
	results,
	progress,
	goal,
}: {
	copy: Copy;
	/** 始めたときの記録。古い出題にはない */
	before: SessionStart | undefined;
	finishedAt: number;
	results: { questionId: string; correct: boolean }[];
	progress: Progress;
	goal: Goal;
}): Highlight[] {
	const text = copy.highlights;
	const out: Highlight[] = [];
	const today = dayKey(finishedAt);
	const seen = progress.days?.[today]?.seen ?? 0;

	if (before) {
		// 日をまたいで解き終えたら、今日の分は 0 から始まっている
		const seenBefore = before.day === today ? before.seen : 0;
		const streak = currentStreak(progress.days, today);
		if (seenBefore === 0 && streak > 0) {
			const total = activeDays(progress.days).length;
			const isBest = streak > 1 && streak === longestStreak(progress.days);
			out.push({
				kind: "streak",
				title:
					streak === 1 ? text.firstDay : fill(text.streak, { days: streak }),
				note:
					streak === 1
						? total === 1
							? text.firstDayNote
							: fill(text.totalDays, { days: total })
						: isBest && total > streak
							? text.longest
							: fill(text.nextMilestone, { days: nextStreakMilestone(streak) }),
				special: isStreakMilestone(streak),
			});
		}
		if (seenBefore < goal.daily && seen >= goal.daily) {
			out.push({
				kind: "goal",
				title: text.goal,
				note: fill(text.goalNote, { count: seen }),
				special: true,
			});
		}
		const covered = crossedCovered(
			before.covered,
			Object.keys(progress.records).length,
		);
		if (covered !== undefined) {
			out.push({
				kind: "covered",
				title: fill(text.covered, { count: covered }),
				special: true,
			});
		}
	}

	const correct = results.filter((r) => r.correct);
	if (results.length >= PERFECT_MIN && correct.length === results.length) {
		out.push({ kind: "perfect", title: text.perfect, special: true });
	}
	// 今回は正解したのに間違えた記録があれば、前に間違えた問題
	const recovered = correct.filter(
		(r) => progress.records[r.questionId]?.missed,
	).length;
	if (recovered > 0) {
		out.push({
			kind: "recovered",
			title: fill(text.recovered, { count: recovered }),
			special: false,
		});
	}
	return out;
}
