import trends from "~/data/exam-trends.json";
import {
	EXAM_GENRES,
	type ExamGenreId,
	type GenreId,
	isExamGenreId,
	type TopicId,
	topicIdsOf,
} from "./genres";

/** 出題の割合を示す棒の右端。画面の中で縮尺をそろえ、最大の 55% が収まる値にする */
export const SHARE_AXIS_MAX = 0.6;

export const TREND_YEARS = trends.years;

type Counts = Record<string, number[]>;
const COUNTS = trends.genres as Record<ExamGenreId, Counts>;

export interface TopicTrend {
	topic: TopicId;
	/** 年ごとの出題数（TREND_YEARS の順）。1 ジャンルは各年 50 問 */
	byYear: number[];
	/** ジャンルの中での割合（3 回分の合計） */
	share: number;
}

export function topicTrends(genre: ExamGenreId): TopicTrend[] {
	const counts = COUNTS[genre];
	const rows = topicIdsOf(genre).map((topic, i) => ({
		topic,
		byYear: TREND_YEARS.map((y) => counts[String(y)][i]),
	}));
	const total = rows.flatMap((r) => r.byYear).reduce((a, b) => a + b, 0);
	return rows.map((r) => ({
		...r,
		share: r.byYear.reduce((a, b) => a + b, 0) / total,
	}));
}

/**
 * 本番の全 10 ジャンルに占める、分野の割合。ジャンルの出題数はどれも等しい。
 * 本番のジャンルにない時事は 0 とし、「先に取り組む分野」には出さない
 */
export const examShare = (genre: GenreId, topic: TopicId) =>
	isExamGenreId(genre)
		? (topicTrends(genre).find((t) => t.topic === topic)?.share ?? 0) /
			EXAM_GENRES.length
		: 0;

export const FORM_LABELS = {
	direct: "短い文で答えを直接問う",
	choose: "「次のうち」から選ぶ",
	meaning: "言葉や用語の意味を問う",
	image: "画像を見て答える",
	negative: "間違い・当てはまらないものを選ぶ",
} as const;
export type FormId = keyof typeof FORM_LABELS;

export function formTrends() {
	const forms = trends.forms as Record<string, Record<FormId, number>>;
	const ids = Object.keys(FORM_LABELS) as FormId[];
	const rows = ids.map((id) => ({
		id,
		label: FORM_LABELS[id],
		count: TREND_YEARS.reduce((sum, y) => sum + forms[String(y)][id], 0),
	}));
	const total = rows.reduce((sum, r) => sum + r.count, 0);
	return rows
		.map((r) => ({ ...r, share: r.count / total }))
		.sort((a, b) => b.count - a.count);
}
