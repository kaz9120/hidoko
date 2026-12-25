import art from "~/data/questions/art.json";
import culture from "~/data/questions/culture.json";
import geoHistory from "~/data/questions/geo-history.json";
import kotoba from "~/data/questions/kotoba.json";
import life from "~/data/questions/life.json";
import news2026 from "~/data/questions/news-2026.json";
import politicsEconomy from "~/data/questions/politics-economy.json";
import science from "~/data/questions/science.json";
import society from "~/data/questions/society.json";
import sports from "~/data/questions/sports.json";
import world from "~/data/questions/world.json";
import { GENRE_IDS, type GenreId, type TopicId } from "./genres";

interface QuestionData {
	id: string;
	topic: string;
	level: number;
	question: string;
	answer: string;
	/** 誤答の 3 つ */
	distractors: string[];
	explanation: string;
	/** 出典にした Wikipedia 日本語版の記事名 */
	article: string;
	/** 出典の記事に含まれる語句。scripts/verify-questions.ts が照合する */
	evidence: string;
	/** 周辺知識として読む記事名 */
	related: string[];
}

export interface Question extends Omit<QuestionData, "topic"> {
	genre: GenreId;
	topic: TopicId;
}

const DATA: Record<GenreId, QuestionData[]> = {
	kotoba,
	"geo-history": geoHistory,
	"politics-economy": politicsEconomy,
	society,
	world,
	science,
	life,
	sports,
	art,
	culture,
	"news-2026": news2026,
};

export const QUESTIONS: Question[] = GENRE_IDS.flatMap((genre) =>
	DATA[genre].map((q) => ({ ...q, genre, topic: q.topic as TopicId })),
);

const BY_ID = new Map(QUESTIONS.map((q) => [q.id, q]));

export const questionById = (id: string) => BY_ID.get(id);
