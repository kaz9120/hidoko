import type { Locale } from "app-kit/copy";

/** 第9回知識検定の実施概要。出典: https://www.kentei-uketsuke.com/sys/knowledge/entry */
export const EXAM = {
	date: "2027-02-07",
	entryDeadline: "2027-01-14",
	url: "https://www.kentei-uketsuke.com/knowledge/",
	questions: 500,
	perGenre: 50,
	minutes: 110,
	/** 合格には、全体の点と、領域ごとの点の両方が要る */
	passTotal: 350,
	passPerGenre: 20,
} as const;

export const SECONDS_PER_QUESTION = (EXAM.minutes * 60) / EXAM.questions;

const DAY = 24 * 60 * 60 * 1000;

/** 端末の時刻での日付（2026-12-25 の形） */
export const dayKey = (time: number) => {
	const d = new Date(time);
	const pad = (n: number) => String(n).padStart(2, "0");
	return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

/** 日付を、曜日まで書く */
export const formatDay = (locale: Locale, date: string) =>
	new Intl.DateTimeFormat(locale, {
		year: "numeric",
		month: "long",
		day: "numeric",
		weekday: "short",
		timeZone: "UTC",
	}).format(new Date(date));

/** 端末の時刻での、日付と時刻 */
export const formatTime = (locale: Locale, time: number) =>
	new Intl.DateTimeFormat(locale, {
		month: "short",
		day: "numeric",
		hour: "numeric",
		minute: "2-digit",
	}).format(time);

/** 今日から date までの日数。当日は 0、過ぎていれば負の数 */
export const daysUntil = (date: string, now: number) =>
	Math.round(
		(Date.parse(`${date}T00:00:00Z`) - Date.parse(`${dayKey(now)}T00:00:00Z`)) /
			DAY,
	);
