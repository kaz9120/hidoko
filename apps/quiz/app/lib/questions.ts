import { GENRE_IDS, type GenreId, type TopicId } from "./genres";
import { idle, prefersLessData } from "./preload";
import { type Level, metaById, type QuestionMeta } from "./question-index";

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

export interface Question
	extends Omit<QuestionData, "topic" | "level">,
		QuestionMeta {
	topic: TopicId;
	level: Level;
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
const done = new Set<GenreId>();

/** 読み込みを終えたジャンルか */
export const isGenreLoaded = (genre: GenreId) => done.has(genre);

export function loadGenre(genre: GenreId) {
	const running = loading.get(genre);
	if (running) return running;
	const promise = LOADERS[genre]()
		.then(({ default: questions }) => {
			for (const q of questions)
				loaded.set(q.id, {
					...q,
					genre,
					topic: q.topic as TopicId,
					level: q.level as Level,
				});
			done.add(genre);
		})
		.catch((error: unknown) => {
			// 通信が切れたときなどに、次の操作で読み直せるようにする
			loading.delete(genre);
			throw error;
		});
	loading.set(genre, promise);
	return promise;
}

/** 始めるボタンを押してから待たせないよう、手の空いたときに問題を順に読んでおく */
export async function warmQuestions(): Promise<void> {
	if (prefersLessData()) return;
	for (const genre of GENRE_IDS) {
		await idle();
		// 通信が切れていたらやめる。始めるときに読み直す
		await loadGenre(genre);
	}
}

export const genresOf = (ids: string[]) => [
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
