// 出題の傾向は、学習の順番を決めるためだけに使い、画面には出さない。

import trends from "~/data/exam-trends.json";
import {
	EXAM_GENRE_IDS,
	type ExamGenreId,
	type GenreId,
	isExamGenreId,
	type TopicId,
	topicIdsOf,
} from "./genres";

const COUNTS = trends.genres as Record<ExamGenreId, Record<string, number[]>>;

/** ジャンルの中で、分野が占める割合（集計した回の合計） */
function shareInGenre(genre: ExamGenreId, topic: TopicId) {
	const years = Object.values(COUNTS[genre]);
	const index = topicIdsOf(genre).indexOf(topic);
	const own = years.reduce((sum, counts) => sum + (counts[index] ?? 0), 0);
	return own / years.flat().reduce((a, b) => a + b, 0);
}

/**
 * 本番の全 10 ジャンルに占める、分野の割合。ジャンルの出題数はどれも等しい。
 * 本番のジャンルにない時事は 0 とし、「先に取り組む分野」には出さない
 */
export const examShare = (genre: GenreId, topic: TopicId) =>
	isExamGenreId(genre) ? shareInGenre(genre, topic) / EXAM_GENRE_IDS.length : 0;
