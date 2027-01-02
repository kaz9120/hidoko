import type { Locale } from "app-kit/copy";

/** 第9回知識検定の実施概要。出典: https://www.kentei-uketsuke.com/sys/knowledge/entry */
export const EXAM = {
	date: "2027-02-07",
	questions: 500,
	perGenre: 50,
	minutes: 110,
	/** 合格には、全体の点と、領域ごとの点の両方が要る */
	passTotal: 350,
	passPerGenre: 20,
} as const;

export const SECONDS_PER_QUESTION = (EXAM.minutes * 60) / EXAM.questions;

/** 端末の時刻での日付（2026-12-25 の形） */
export const dayKey = (time: number) => {
	const d = new Date(time);
	const pad = (n: number) => String(n).padStart(2, "0");
	return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

/** 端末の時刻での日付で数えて、何日たったか */
export const daysBetween = (from: number, to: number) =>
	Math.round(
		(new Date(to).setHours(0, 0, 0, 0) - new Date(from).setHours(0, 0, 0, 0)) /
			(24 * 60 * 60 * 1000),
	);

/** 端末の時刻での、日付と時刻 */
export const formatTime = (locale: Locale, time: number) =>
	new Intl.DateTimeFormat(locale, {
		month: "short",
		day: "numeric",
		hour: "numeric",
		minute: "2-digit",
	}).format(time);
