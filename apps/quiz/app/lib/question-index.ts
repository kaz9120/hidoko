import index from "~/data/question-index.json";
import { GENRE_IDS, type GenreId, type TopicId } from "./genres";

/** 問題の本文を読まずに分かること。成績の集計と出題の選び方は、これだけで足りる */
export interface QuestionMeta {
	id: string;
	genre: GenreId;
	topic: TopicId;
	level: Level;
}

/** 1 は小中学校で習うこと（時事では、大きく報道された出来事）、2 は検定の標準、3 はその先の知識 */
export const LEVELS = [1, 2, 3] as const;
export type Level = (typeof LEVELS)[number];

export const isLevel = (value: number): value is Level =>
	LEVELS.includes(value as Level);

/**
 * ジャンルごとに、分野の記号と難しさを問題の順に並べた文字列。id は 001 からの連番なので、位置で決まる。
 * 問題データを書き換えるスクリプトが作る。ずれていないことは coach.test.ts で確かめる。
 */
const INDEX = index as Record<GenreId, { topics: string; levels: string }>;

export const QUESTION_INDEX: QuestionMeta[] = GENRE_IDS.flatMap((genre) =>
	[...INDEX[genre].topics].map((topic, i) => ({
		id: `${genre}-${String(i + 1).padStart(3, "0")}`,
		genre,
		topic: topic as TopicId,
		level: Number(INDEX[genre].levels[i]) as Level,
	})),
);

const BY_ID = new Map(QUESTION_INDEX.map((q) => [q.id, q]));

export const metaById = (id: string) => BY_ID.get(id);
