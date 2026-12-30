/** 本番の 10 ジャンル。並びは本番の出題順で、10 問ごとに一巡する */
export const EXAM_GENRE_IDS = [
	"kotoba",
	"geo-history",
	"politics-economy",
	"society",
	"world",
	"science",
	"life",
	"sports",
	"art",
	"culture",
] as const;
export type ExamGenreId = (typeof EXAM_GENRE_IDS)[number];
