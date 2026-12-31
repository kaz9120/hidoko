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

/** 本番のジャンルに、独立して学ぶ時事を足したもの */
export const GENRE_IDS = [...EXAM_GENRE_IDS, "news-2026"] as const;
export type GenreId = (typeof GENRE_IDS)[number];

export const TOPIC_IDS = ["a", "b", "c", "d", "e", "f"] as const;
export type TopicId = (typeof TOPIC_IDS)[number];

/** 分野の数はジャンルによって違う。名前は app/copy の genres にある */
export const topicIdsOf = (id: GenreId): TopicId[] =>
	id === "news-2026" ? [...TOPIC_IDS] : TOPIC_IDS.slice(0, 5);

export const isExamGenreId = (id: GenreId): id is ExamGenreId =>
	EXAM_GENRE_IDS.includes(id as ExamGenreId);

export const isGenreId = (value: string | null): value is GenreId =>
	GENRE_IDS.includes(value as GenreId);

export const isTopicId = (value: string | null): value is TopicId =>
	TOPIC_IDS.includes(value as TopicId);
