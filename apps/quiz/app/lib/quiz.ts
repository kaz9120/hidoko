import {
	EXAM_GENRE_IDS,
	type GenreId,
	isExamGenreId,
	type TopicId,
} from "./genres";
import {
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
	/** 早押しで、問題文の何文字目で押したか。まだなら null。早押しでなければ undefined */
	stop?: number | null;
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

/** 正答率の低い分野と、間違えた問題が出やすいように重みを付けて選ぶ */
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
		.map((q) => {
			const r = progress.records[q.id];
			const miss = topicMiss.get(key(q)) ?? 0.5;
			const own = r ? (r.streak === 0 ? 2 : 1 / (1 + r.streak)) : 1;
			// 重み付きの非復元抽出（Efraimidis–Spirakis）
			return { q, order: random() ** (1 / (miss ** 2 * own)) };
		})
		.sort((a, b) => b.order - a.order)
		.slice(0, count)
		.map(({ q }) => q);
}

export function selectQuestions(
	request: QuizRequest,
	questions: QuestionMeta[],
	progress: Progress,
	now: number,
	random: Random = Math.random,
): QuestionMeta[] {
	const pool = questions.filter(
		(q) =>
			(!request.genre || q.genre === request.genre) &&
			(!request.topic || q.topic === request.topic) &&
			(!request.level || q.level === request.level),
	);
	switch (request.mode) {
		case "review":
			return shuffle(
				pool.filter((q) => isDue(progress.records[q.id], now)),
				random,
			).slice(0, request.count);
		case "weak":
			return pickWeak(
				// 時事は独立したジャンルなので、選んだときだけ出す
				request.genre ? pool : pool.filter((q) => isExamGenreId(q.genre)),
				request.count,
				progress,
				random,
			);
		case "train":
			return request.genre
				? leastSeen(pool, progress, random).slice(0, request.count)
				: rotateGenres(pool, request.count, progress, random);
		// 前の版の「今日の学習」。途中の出題から続けて解くときに残っている
		case "plan":
		case "quick":
		case "mock":
		// 挑戦状の問題はリンクで決まっているので、ここで選ぶのは続けて解くときだけ
		case "challenge":
			return rotateGenres(pool, request.count, progress, random);
	}
}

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

export const createSession = (
	request: QuizRequest,
	selected: Question[],
	now: number,
	/** 早押しにする。選択肢がないと解けない問題は、初めから選択肢を出す */
	buzz = false,
	random: Random = Math.random,
): QuizSession => ({
	mode: request.mode,
	request,
	index: 0,
	startedAt: now,
	items: selected.map((q) => ({
		questionId: q.id,
		options: shuffle([q.answer, ...q.distractors], random),
		...(buzz && !NEEDS_OPTIONS.test(q.question) ? { stop: null } : {}),
	})),
});

/** 模試は最後にまとめて答え合わせをする。それ以外は 1 問ごとに解説を出す */
export const revealsAtEnd = (session: QuizSession) => session.mode === "mock";

const updateCurrent = (
	session: QuizSession,
	change: Partial<QuizItem>,
): QuizSession => ({
	...session,
	items: session.items.map((item, i) =>
		i === session.index ? { ...item, ...change } : item,
	),
});

export const chooseOption = (session: QuizSession, chosen: string | null) =>
	updateCurrent(session, { chosen });

/** 早押しのボタンを押した。問題文を止めて、選択肢を出す */
export const pressBuzzer = (session: QuizSession, stop: number) =>
	updateCurrent(session, { stop });
