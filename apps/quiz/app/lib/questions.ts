import { useEffect, useState } from "react";
import type { GenreId, TopicId } from "./genres";
import { metaById, type QuestionMeta } from "./question-index";

export interface QuestionImage {
	/** 元のファイルの名前（Wikimedia Commons） */
	file: string;
	width: number;
	height: number;
	/** 答えを明かさない、画像の説明 */
	alt: string;
	author: string;
	license: string;
	licenseUrl?: string;
}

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
	image?: QuestionImage;
}

export interface Question extends Omit<QuestionData, "topic">, QuestionMeta {
	topic: TopicId;
}

type Loader = () => Promise<{ default: QuestionData[] }>;

/** 全部で数千問あるので、ジャンルごとに分け、使うときに読む */
const LOADERS: Record<GenreId, Loader> = {
	kotoba: () => import("~/data/questions/kotoba.json"),
	"geo-history": () => import("~/data/questions/geo-history.json"),
	"politics-economy": () => import("~/data/questions/politics-economy.json"),
	society: () => import("~/data/questions/society.json"),
	world: () => import("~/data/questions/world.json"),
	science: () => import("~/data/questions/science.json"),
	life: () => import("~/data/questions/life.json"),
	sports: () => import("~/data/questions/sports.json"),
	art: () => import("~/data/questions/art.json"),
	culture: () => import("~/data/questions/culture.json"),
	"news-2026": () => import("~/data/questions/news-2026.json"),
};

const loaded = new Map<string, Question>();
const loading = new Map<GenreId, Promise<void>>();

function loadGenre(genre: GenreId) {
	const running = loading.get(genre);
	if (running) return running;
	const promise = LOADERS[genre]()
		.then(({ default: questions }) => {
			for (const q of questions)
				loaded.set(q.id, { ...q, genre, topic: q.topic as TopicId });
		})
		.catch((error: unknown) => {
			// 通信が切れたときなどに、次の操作で読み直せるようにする
			loading.delete(genre);
			throw error;
		});
	loading.set(genre, promise);
	return promise;
}

const genresOf = (ids: string[]) => [
	...new Set(
		ids.flatMap((id) => {
			const meta = metaById(id);
			return meta ? [meta.genre] : [];
		}),
	),
];

export async function loadQuestions(ids: string[]): Promise<Question[]> {
	await Promise.all(genresOf(ids).map(loadGenre));
	return ids.flatMap((id) => loaded.get(id) ?? []);
}

/** 読み込みを終えた問題を引く。まだなら undefined */
export const loadedQuestion = (id: string) => loaded.get(id);

export type QuestionsState = "loading" | "ready" | "error";

/** ids の問題を読み込む。ready になったら loadedQuestion で引ける */
export function useQuestions(ids: string[]) {
	const key = genresOf(ids).join(",");
	const [settled, setSettled] = useState<{
		key: string;
		state: QuestionsState;
	}>();
	const [attempt, setAttempt] = useState(0);

	// biome-ignore lint/correctness/useExhaustiveDependencies: attempt は読み直しの合図
	useEffect(() => {
		let cancelled = false;
		const settle = (state: QuestionsState) => {
			if (!cancelled) setSettled({ key, state });
		};
		const genres = key === "" ? [] : (key.split(",") as GenreId[]);
		Promise.all(genres.map(loadGenre)).then(
			() => settle("ready"),
			() => settle("error"),
		);
		return () => {
			cancelled = true;
		};
	}, [key, attempt]);

	const state: QuestionsState =
		settled?.key === key ? settled.state : "loading";
	return {
		state,
		retry: () => {
			setSettled(undefined);
			setAttempt((n) => n + 1);
		},
	};
}
