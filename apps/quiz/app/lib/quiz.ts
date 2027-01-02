import {
	EXAM_GENRE_IDS,
	type GenreId,
	isExamGenreId,
	type TopicId,
} from "./genres";
import {
	type AnswerRecord,
	daysSince,
	dueAt,
	isDue,
	type Progress,
	type QuizMode,
	smoothedAccuracy,
	tally,
} from "./progress";
import type { Level, QuestionMeta } from "./question-index";
import type { Question } from "./questions";

export interface QuizItem {
	questionId: string;
	/** 画面に出す順に並べた選択肢 */
	options: string[];
	/** 選んだ選択肢。まだなら undefined、「わからない」は null */
	chosen?: string | null;
	/** 復習で出した問題の、前に解いたときのこと。復習でなければ undefined */
	last?: { days: number; correct: boolean };
	/** 答える前から、復習に入っていたか */
	inReview?: boolean;
	/** 復習で、迷った末に正解したので、間隔を延ばさなかったか */
	slow?: boolean;
}

/** 出題を始めたときの記録。解き終えたときに、何が進んだかを比べる */
export interface SessionStart {
	/** 始めた日 */
	day: string;
	/** その日に、それまでに解いた数 */
	seen: number;
	/** 一度でも解いた問題の数 */
	covered: number;
}

export interface QuizSession {
	mode: QuizMode;
	items: QuizItem[];
	startedAt: number;
	/** 今見ている問題の位置 */
	index: number;
	/** 同じ条件でもう一度始めるときに使う */
	request: QuizRequest;
	finishedAt?: number;
	/** 途中から残し始めたので、古い出題にはない */
	before?: SessionStart;
}

export interface QuizRequest {
	mode: QuizMode;
	count: number;
	genre?: GenreId;
	topic?: TopicId;
	level?: Level;
	/** 挑戦状を送った人の正解数 */
	rival?: number;
}

/** 練習で選ぶ範囲 */
export type QuizRange = Pick<QuizRequest, "genre" | "topic" | "level">;

/** 1 回の復習で出す、最も多い数。思い出すのは選ぶだけより疲れるので、すぐ終わる数にする */
export const REVIEW_COUNT = 5;

type Random = () => number;

export function shuffle<T>(items: readonly T[], random: Random): T[] {
	const out = [...items];
	for (let i = out.length - 1; i > 0; i--) {
		const j = Math.floor(random() * (i + 1));
		[out[i], out[j]] = [out[j], out[i]];
	}
	return out;
}

/** 解いた回数の少ない問題から選ぶ。同じ回数の中では順不同 */
const leastSeen = (pool: QuestionMeta[], progress: Progress, random: Random) =>
	shuffle(pool, random).sort(
		(a, b) =>
			(progress.records[a.id]?.seen ?? 0) - (progress.records[b.id]?.seen ?? 0),
	);

/** 本番と同じく、10 ジャンルを順に一巡させながら選ぶ */
function rotateGenres(
	pool: QuestionMeta[],
	count: number,
	progress: Progress,
	random: Random,
) {
	const byGenre = EXAM_GENRE_IDS.map((genre) =>
		leastSeen(
			pool.filter((q) => q.genre === genre),
			progress,
			random,
		),
	);
	const picked: QuestionMeta[] = [];
	for (let round = 0; picked.length < count; round++) {
		const row = byGenre.flatMap((qs) => (qs[round] ? [qs[round]] : []));
		if (row.length === 0) break;
		picked.push(...row);
	}
	return picked.slice(0, count);
}

/** 正答率の低い分野ほど出やすいように重みを付けて、まだ解いていない問題から選ぶ */
function pickWeak(
	pool: QuestionMeta[],
	count: number,
	progress: Progress,
	random: Random,
) {
	const topicMiss = new Map<string, number>();
	const key = (q: QuestionMeta) => `${q.genre}/${q.topic}`;
	for (const k of new Set(pool.map(key))) {
		const t = tally(
			pool.filter((q) => key(q) === k),
			progress,
		);
		topicMiss.set(k, 1 - smoothedAccuracy(t));
	}
	return pool
		.filter((q) => !progress.records[q.id])
		.map((q) => {
			const miss = topicMiss.get(key(q)) ?? 0.5;
			// 重み付きの非復元抽出（Efraimidis–Spirakis）
			return { q, order: random() ** (1 / miss ** 2) };
		})
		.sort((a, b) => b.order - a.order)
		.slice(0, count)
		.map(({ q }) => q);
}

/**
 * 復習の時期が来た問題から選ぶ。たまっているときに広く薄く出すと、次に会うまでに忘れてしまうので、
 * 一度思い出せた問題を先に出して覚えきり、残りは間違えたばかりの問題から出す。
 */
function pickReview(
	pool: QuestionMeta[],
	count: number,
	progress: Progress,
	now: number,
	random: Random,
) {
	const rank = (record: AnswerRecord) =>
		// 今日間違えた問題は、答えを見たばかりなので後に回す
		record.streak > 0 ? 0 : daysSince(record, now) > 0 ? 1 : 2;
	const due = shuffle(
		pool.flatMap((q) => {
			const record = progress.records[q.id];
			return isDue(record, now) ? [{ q, record, rank: rank(record) }] : [];
		}),
		random,
	).sort(
		(a, b) =>
			a.rank - b.rank ||
			// 今日の間違いは古い順にして、同じ問題だけが続けて出ないようにする
			(a.rank === 1
				? b.record.lastAt - a.record.lastAt
				: (dueAt(a.record) ?? 0) - (dueAt(b.record) ?? 0)),
	);
	const picked = due.slice(0, count);
	// 覚えかけの問題で埋まり続けて、前の日までの間違いに会えなくならないように、1 問は入れる
	const waiting = due.find((d) => d.rank === 1);
	if (count > 1 && waiting && !picked.includes(waiting))
		picked[picked.length - 1] = waiting;
	return picked.map(({ q }) => q);
}

export function selectQuestions(
	request: QuizRequest,
	questions: QuestionMeta[],
	progress: Progress,
	now: number,
	random: Random = Math.random,
): QuestionMeta[] {
	const pool = questions.filter(inRange(request));
	switch (request.mode) {
		case "review":
			return shuffle(
				pickReview(pool, request.count, progress, now, random),
				random,
			);
		case "weak":
			return pickWeak(
				// 時事は独立したジャンルなので、選んだときだけ出す
				request.genre ? pool : pool.filter((q) => isExamGenreId(q.genre)),
				request.count,
				progress,
				random,
			);
		// 前の版の「今日の学習」。途中の出題から続けて解くときに残っている
		case "plan":
		case "quick":
		case "train": {
			// 解いた問題は、選んだ範囲を解き終えるまで混ぜない
			const fresh = hasUnseen(request, questions, progress)
				? pool.filter((q) => !progress.records[q.id])
				: pool;
			return request.genre
				? leastSeen(fresh, progress, random).slice(0, request.count)
				: rotateGenres(fresh, request.count, progress, random);
		}
		case "mock":
		// 挑戦状の問題はリンクで決まっているので、ここで選ぶのは続けて解くときだけ
		case "challenge":
			return rotateGenres(pool, request.count, progress, random);
	}
}

const inRange =
	({ genre, topic, level }: QuizRange) =>
	(q: QuestionMeta) =>
		(!genre || q.genre === genre) &&
		(!topic || q.topic === topic) &&
		(!level || q.level === level);

/** 選んだ範囲に、まだ解いていない問題があるか */
export const hasUnseen = (
	range: QuizRange,
	questions: QuestionMeta[],
	progress: Progress,
) =>
	questions.some(
		(q) =>
			inRange(range)(q) &&
			(range.genre !== undefined || isExamGenreId(q.genre)) &&
			!progress.records[q.id],
	);

/** 結果の画面から続けて解くときの出題。数は、実際に出せる問題の数に合わせる */
export function nextRequest(
	{ mode, request }: QuizSession,
	questions: QuestionMeta[],
	progress: Progress,
	now: number,
): QuizRequest {
	const quick: QuizRequest = { mode: "quick", count: 10 };
	// 挑戦状の問題は解き終えたので、続きはおまかせで出す
	if (mode === "challenge") return quick;
	// 選んだ範囲に新しい問題が残っていなければ、解いた問題に戻らず、おまかせにする
	if (mode === "train" && !hasUnseen(request, questions, progress))
		return quick;
	// 「あとで見る」と解き直しも復習に数えるので、選んだ問題の数を引き継がない
	const count =
		mode === "review" ? Math.min(request.count, REVIEW_COUNT) : request.count;
	const { length } = selectQuestions(
		{ ...request, count },
		questions,
		progress,
		now,
	);
	// 復習する問題が残っていないときも、おまかせにする
	return length > 0 ? { ...request, count: length } : quick;
}

/** 選択肢を見ないと答えが決まらない設問。「次のうち」「どれか」「〜でないのは誰か」など */
const NEEDS_OPTIONS =
	/次の|どれ|正しい|適切|当てはまる|あてはまる|(含まれない|ていない|でない)[^、。]{0,6}(誰|どこ)か。$/;

/**
 * 復習で、問題文だけを見せておく時間（ミリ秒）。選択肢を見る前に、思い出す間を作る。
 * 読み終わるころに出すので、長い問題文ほど長い。選択肢がないと解けない設問では待たせない。
 */
export const recallTime = (question: string) =>
	NEEDS_OPTIONS.test(question)
		? 0
		: Math.min(1200 + question.length * 50, 4000);

/** 4 つの選択肢を読み終えてから、さらに考え込んだとみなす時間（ミリ秒） */
const HESITATION = 7000;

/** 復習で、迷った末に答えたか。elapsed は、選択肢が出てから答えるまでの時間 */
export const isSlow = (
	{ question, image }: Pick<Question, "question" | "image">,
	elapsed: number,
) =>
	elapsed >
	HESITATION +
		// 選択肢を待たせない設問は、問題文を読む時間も含んでいる
		(recallTime(question) > 0 ? 0 : question.length * 50) +
		// 画像は、出るのを待って、見る時間がかかる
		(image ? 4000 : 0);

const lastOf = (record: AnswerRecord | undefined, now: number) =>
	record && {
		days: daysSince(record, now),
		correct: record.streak > 0,
	};

export const createSession = (
	request: QuizRequest,
	selected: Question[],
	now: number,
	/** 復習にする。前の成績から、なぜ出したのかを添える */
	progress?: Progress,
	random: Random = Math.random,
): QuizSession => ({
	mode: request.mode,
	request,
	index: 0,
	startedAt: now,
	items: selected.map((q) => ({
		questionId: q.id,
		options: shuffle([q.answer, ...q.distractors], random),
		last: lastOf(progress?.records[q.id], now),
	})),
});

/** 模試は最後にまとめて答え合わせをする。それ以外は 1 問ごとに解説を出す */
export const revealsAtEnd = (session: QuizSession) => session.mode === "mock";

export const chooseOption = (
	session: QuizSession,
	chosen: string | null,
	answered: Pick<QuizItem, "inReview" | "slow"> = {},
): QuizSession => ({
	...session,
	items: session.items.map((item, i) =>
		i === session.index ? { ...item, ...answered, chosen } : item,
	),
});
