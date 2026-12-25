import index from "~/data/question-index.json";
import { GENRE_IDS, type GenreId, type TopicId } from "./genres";

/** 問題の本文を読まずに分かること。成績の集計と出題の選び方は、これだけで足りる */
export interface QuestionMeta {
	id: string;
	genre: GenreId;
	topic: TopicId;
}

/**
 * ジャンルごとに、分野の記号を問題の順に並べた文字列。id は 001 からの連番なので、位置で決まる。
 * 問題データを書き換えるスクリプトが作る。ずれていないことは questions.test.ts で確かめる。
 */
const TOPICS = index as Record<GenreId, string>;

export const QUESTION_INDEX: QuestionMeta[] = GENRE_IDS.flatMap((genre) =>
	[...TOPICS[genre]].map((topic, i) => ({
		id: `${genre}-${String(i + 1).padStart(3, "0")}`,
		genre,
		topic: topic as TopicId,
	})),
);

const BY_ID = new Map(QUESTION_INDEX.map((q) => [q.id, q]));

export const metaById = (id: string) => BY_ID.get(id);
