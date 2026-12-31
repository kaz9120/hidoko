import { EXAM } from "./exam";
import {
	EXAM_GENRE_IDS,
	type ExamGenreId,
	type GenreId,
	isExamGenreId,
	type TopicId,
} from "./genres";
import { firstTryCorrect, type Progress } from "./progress";
import type { QuestionMeta } from "./question-index";

export interface Goal {
	target: number;
	/** 1 日に解く数の目標 */
	daily: number;
	examDate: string;
	/** 前に受けたときの、領域ごとの正解数（50 問中） */
	baseline?: Record<ExamGenreId, number>;
}

export const DEFAULT_GOAL: Goal = {
	target: 450,
	daily: 60,
	examDate: EXAM.date,
};

/** 時事の分野が、本番ではどの領域で問われるか。d（科学・文化）は領域が散るので数えない */
const NEWS_GENRE: Partial<Record<TopicId, ExamGenreId>> = {
	a: "politics-economy",
	b: "world",
	c: "society",
	e: "sports",
	f: "culture",
};

export const examGenreOf = (q: {
	genre: GenreId;
	topic: TopicId;
}): ExamGenreId | undefined =>
	isExamGenreId(q.genre) ? q.genre : NEWS_GENRE[q.topic];

/** 前の成績がないときに置く正答率。合格の基準（7 割）より少し低くする */
const DEFAULT_RATE = 0.65;
/** 前の成績を、アプリで何問解いたのと同じ重みで扱うか */
const PRIOR_WEIGHT = 30;

export interface GenreForecast {
	genre: ExamGenreId;
	/** 予想する正答率 */
	rate: number;
	/** 予想する点（50 点満点） */
	score: number;
	/** 目標の点に届くために、この領域で取りたい点 */
	target: number;
	/** 予想の元になった、アプリで初めて解いた問題の数 */
	seen: number;
}

export interface Forecast {
	total: number;
	/** 同じ実力でも、出る問題によって動く幅（およそ 9 割がこの中に入る） */
	margin: number;
	genres: GenreForecast[];
}

/**
 * 本番の点を見積もる。
 *
 * 本番は初めて見る問題なので、復習で正解した分は数えず、初めて解いたときの正誤だけを使う。
 * 解いた数が少ないうちは、前の成績に寄せる。
 */
export function forecast(
	questions: QuestionMeta[],
	progress: Progress,
	goal: Goal,
): Forecast {
	const tries = new Map<ExamGenreId, { seen: number; correct: number }>();
	for (const q of questions) {
		const genre = examGenreOf(q);
		const record = progress.records[q.id];
		if (!genre || !record) continue;
		const t = tries.get(genre) ?? { seen: 0, correct: 0 };
		t.seen += 1;
		if (firstTryCorrect(record)) t.correct += 1;
		tries.set(genre, t);
	}

	const rows = EXAM_GENRE_IDS.map((genre) => {
		const { seen, correct } = tries.get(genre) ?? { seen: 0, correct: 0 };
		const prior = goal.baseline
			? goal.baseline[genre] / EXAM.perGenre
			: DEFAULT_RATE;
		const rate = (prior * PRIOR_WEIGHT + correct) / (PRIOR_WEIGHT + seen);
		return { genre, rate, seen, score: rate * EXAM.perGenre };
	});
	const total = rows.reduce((sum, r) => sum + r.score, 0);
	const room = EXAM.questions - total;
	const gap = Math.max(0, goal.target - total);
	const variance = rows.reduce(
		(sum, r) => sum + EXAM.perGenre * r.rate * (1 - r.rate),
		0,
	);
	return {
		total,
		margin: 1.64 * Math.sqrt(variance),
		// 足りない点は、まだ取れていない点の多い領域ほど多く割り振る
		genres: rows.map((r) => ({
			...r,
			target:
				r.score + (room > 0 ? (gap * (EXAM.perGenre - r.score)) / room : 0),
		})),
	};
}

/** 模試の合否。本番と同じ 500 問のときだけ決められる */
export function examVerdict(results: { genre: GenreId; correct: boolean }[]) {
	if (results.length !== EXAM.questions) return undefined;
	const total = results.filter((r) => r.correct).length;
	const short = EXAM_GENRE_IDS.filter(
		(genre) =>
			results.filter((r) => r.genre === genre && r.correct).length <
			EXAM.passPerGenre,
	);
	return { passed: total >= EXAM.passTotal && short.length === 0, short };
}
