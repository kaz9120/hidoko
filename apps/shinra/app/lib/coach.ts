import { EXAM } from "./exam";
import {
	EXAM_GENRE_IDS,
	type ExamGenreId,
	type GenreId,
	isExamGenreId,
	type TopicId,
} from "./genres";
import { firstTryCorrect, isDue, type Progress } from "./progress";
import type { QuestionMeta } from "./question-index";
import { examShare } from "./trends";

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

/** 「今日の学習」に入れる、復習と時事の割合の上限 */
const REVIEW_SHARE = 0.4;
const NEWS_SHARE = 0.2;

type Random = () => number;

/**
 * 今日解く問題を選ぶ。時期の来た復習、まだ解いていない時事、点を伸ばせる余地の大きい分野の新しい問題の順に入れる。
 */
export function selectPlan(
	count: number,
	questions: QuestionMeta[],
	progress: Progress,
	goal: Goal,
	now: number,
	random: Random = Math.random,
): QuestionMeta[] {
	const rate = new Map(
		forecast(questions, progress, goal).genres.map((g) => [g.genre, g.rate]),
	);
	// 重み付きの非復元抽出（Efraimidis–Spirakis）
	const draw = (
		pool: QuestionMeta[],
		n: number,
		weight: (q: QuestionMeta) => number,
	) =>
		pool
			// random() ** (1 / w) と同じ順になる。重みが小さいと 0 に潰れるので、対数で比べる
			.map((q) => ({
				q,
				order: Math.log(random()) / Math.max(weight(q), 1e-6),
			}))
			.sort((a, b) => b.order - a.order)
			.slice(0, Math.max(0, n))
			.map(({ q }) => q);

	const due = questions.filter((q) => isDue(progress.records[q.id], now));
	const fresh = questions.filter((q) => !progress.records[q.id]);
	const freshExam = fresh.filter((q) => isExamGenreId(q.genre));
	const freshNews = fresh.filter((q) => !isExamGenreId(q.genre));

	const topicSize = new Map<string, number>();
	for (const q of freshExam) {
		const key = `${q.genre}/${q.topic}`;
		topicSize.set(key, (topicSize.get(key) ?? 0) + 1);
	}
	const need = (q: QuestionMeta) => {
		const genre = examGenreOf(q);
		const miss = genre ? 1 - (rate.get(genre) ?? DEFAULT_RATE) : 0.3;
		if (!isExamGenreId(q.genre)) return miss;
		// 分野の出題の割合を、残っている問題の数で割り、収録数の偏りが出題に響かないようにする
		return (
			(miss * examShare(q.genre, q.topic)) /
			(topicSize.get(`${q.genre}/${q.topic}`) ?? 1)
		);
	};

	const picked = [
		...draw(due, Math.floor(count * REVIEW_SHARE), () => 1),
		...draw(freshNews, Math.floor(count * NEWS_SHARE), need),
	];
	picked.push(...draw(freshExam, count - picked.length, need));
	// 新しい問題が足りなければ、残りの復習、時事、解いた回数の少ない問題の順に埋める
	const rest = (pool: QuestionMeta[]) => {
		const have = new Set(picked.map((q) => q.id));
		return pool.filter((q) => !have.has(q.id));
	};
	picked.push(...draw(rest(due), count - picked.length, () => 1));
	picked.push(...draw(rest(freshNews), count - picked.length, need));
	picked.push(
		...rest(questions)
			.sort(
				(a, b) =>
					(progress.records[a.id]?.seen ?? 0) -
					(progress.records[b.id]?.seen ?? 0),
			)
			.slice(0, Math.max(0, count - picked.length)),
	);
	return picked
		.map((q) => ({ q, order: random() }))
		.sort((a, b) => a.order - b.order)
		.map(({ q }) => q);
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

/** 「36,33,27,…」の形（本番の領域の順に 10 個）を読む。形が違えば undefined */
export function parseBaseline(text: string): Goal["baseline"] {
	// Number("") は 0 になるので、空欄は数として読まない
	const values = text
		.split(",")
		.map((v) => (v.trim() === "" ? Number.NaN : Number(v)));
	if (
		values.length !== EXAM_GENRE_IDS.length ||
		values.some((v) => !Number.isInteger(v) || v < 0 || v > EXAM.perGenre)
	)
		return undefined;
	return Object.fromEntries(
		EXAM_GENRE_IDS.map((genre, i) => [genre, values[i]]),
	) as Goal["baseline"];
}
