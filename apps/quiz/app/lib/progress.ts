import { dayKey } from "./exam";
import type { GenreId, TopicId } from "./genres";
import type { QuestionMeta } from "./question-index";

const DAY = 24 * 60 * 60 * 1000;

/** 続けて正解した回数ごとの、次に復習するまでの日数。間違えるとすぐ復習に入る */
const INTERVAL_DAYS = [0, 1, 3, 7, 14, 30];

/** 一度も間違えていない問題を、忘れる前に確かめるまでの日数。続けて正解するほど延ばす */
const CHECK_DAYS = [7, 30, 90, 180];

/** 1 問ごとの成績 */
export interface AnswerRecord {
	seen: number;
	correct: number;
	/** 続けて正解した回数。間違えると 0 に戻る */
	streak: number;
	/** 一度でも、間違えたか、思い出せなかったか。「復習」で出すのは、この問題だけにする */
	missed: boolean;
	/** 初めて解いたときに正解したか。途中から残し始めたので、古い記録にはない */
	first?: boolean;
	lastAt: number;
	/** 最後に解いた日。途中から残し始めたので、古い記録にはない */
	day?: string;
}

export interface SessionSummary {
	at: number;
	mode: QuizMode;
	total: number;
	correct: number;
}

export const QUIZ_MODES = [
	"plan",
	"quick",
	"train",
	"weak",
	"review",
	"mock",
	"challenge",
] as const;

export type QuizMode = (typeof QUIZ_MODES)[number];

export interface Progress {
	records: Record<string, AnswerRecord>;
	/** 新しい順。直近だけを残す */
	sessions: SessionSummary[];
	bookmarks: string[];
	/** 日付ごとの、解いた数。途中から残し始めたので、古い記録にはない */
	days?: Record<string, { seen: number; correct: number }>;
}

export const EMPTY_PROGRESS: Progress = {
	records: {},
	sessions: [],
	bookmarks: [],
};

const MAX_SESSIONS = 50;

/** 答え方。選択肢を見る前に思い出せなかったら、正解しても recalled を false にする */
interface Outcome {
	isCorrect: boolean;
	recalled: boolean;
}

function nextStreak(
	prev: AnswerRecord | undefined,
	{ isCorrect, recalled }: Outcome,
	key: string,
	isLatest: boolean,
) {
	const streak = prev?.streak ?? 0;
	// 遅れて届いた不正解のあとに何回正解したかは分からないので、早めに復習するほうへ寄せる
	if (!isLatest) return isCorrect && recalled ? streak : Math.min(streak, 1);
	if (!isCorrect) return 0;
	// 選べただけの問題は、次の日にもう一度出す
	if (!recalled) return 1;
	// 同じ日に何度も正解しても、日をまたいで覚えているかは分からないので、1 回だけ数える
	return prev?.day === key ? Math.max(streak, 1) : streak + 1;
}

export function applyAnswer(
	progress: Progress,
	questionId: string,
	isCorrect: boolean,
	now: number,
	/** 解いた日。日付は端末の時刻で決まるので、サーバーでは端末から届いた値を渡す */
	key = dayKey(now),
	recalled = true,
): Progress {
	const prev = progress.records[questionId];
	// 通信できなかった端末の解答は遅れて届く。古い解答で、復習の予定を戻さない
	const isLatest = !prev || now >= prev.lastAt;
	const day = progress.days?.[key];
	return {
		...progress,
		days: {
			...progress.days,
			[key]: {
				seen: (day?.seen ?? 0) + 1,
				correct: (day?.correct ?? 0) + (isCorrect ? 1 : 0),
			},
		},
		records: {
			...progress.records,
			[questionId]: {
				seen: (prev?.seen ?? 0) + 1,
				correct: (prev?.correct ?? 0) + (isCorrect ? 1 : 0),
				streak: nextStreak(prev, { isCorrect, recalled }, key, isLatest),
				missed: (prev?.missed ?? false) || !isCorrect || !recalled,
				first: prev ? firstTryCorrect(prev) : isCorrect,
				lastAt: isLatest ? now : prev.lastAt,
				day: isLatest ? key : prev.day,
			},
		},
	};
}

export const addSession = (
	progress: Progress,
	session: SessionSummary,
): Progress => ({
	...progress,
	sessions: [session, ...progress.sessions]
		.sort((a, b) => b.at - a.at)
		.slice(0, MAX_SESSIONS),
});

export const setBookmark = (
	progress: Progress,
	id: string,
	on: boolean,
): Progress => ({
	...progress,
	bookmarks: [
		...(on ? [id] : []),
		...progress.bookmarks.filter((b) => b !== id),
	],
});

/** 別々に解いた 2 つの成績を足し合わせる。どちらの記録も消えない */
export function mergeProgress(a: Progress, b: Progress): Progress {
	const records = { ...a.records };
	for (const [id, y] of Object.entries(b.records)) {
		const x = records[id];
		if (!x) {
			records[id] = y;
			continue;
		}
		const [older, newer] = x.lastAt <= y.lastAt ? [x, y] : [y, x];
		records[id] = {
			seen: x.seen + y.seen,
			correct: x.correct + y.correct,
			streak: newer.streak,
			missed: x.missed || y.missed,
			first: firstTryCorrect(older),
			lastAt: newer.lastAt,
			day: newer.day,
		};
	}
	const days = { ...a.days };
	for (const [key, day] of Object.entries(b.days ?? {})) {
		days[key] = {
			seen: (days[key]?.seen ?? 0) + day.seen,
			correct: (days[key]?.correct ?? 0) + day.correct,
		};
	}
	return {
		records,
		sessions: [...a.sessions, ...b.sessions]
			.sort((x, y) => y.at - x.at)
			.slice(0, MAX_SESSIONS),
		bookmarks: [...new Set([...a.bookmarks, ...b.bookmarks])],
		days,
	};
}

/** 初めて解いたときに正解したか。古い記録では、一度も間違えていなければ正解とみなす */
export const firstTryCorrect = (record: AnswerRecord) =>
	record.first ?? !record.missed;

/** 次に復習する時刻。間違えたことがなければ undefined */
export function dueAt(record: AnswerRecord | undefined): number | undefined {
	if (!record?.missed) return undefined;
	const days = INTERVAL_DAYS[Math.min(record.streak, INTERVAL_DAYS.length - 1)];
	return record.lastAt + days * DAY;
}

export const isDue = (record: AnswerRecord | undefined, now: number) => {
	const due = dueAt(record);
	return due !== undefined && due <= now;
};

/**
 * おまかせに混ぜて、もう一度出す時刻。まだ解いていなければ undefined。
 * 初めに正解した問題も、勘で当たったものや忘れかけたものがあるので、間を空けて出す。
 */
export function againAt(record: AnswerRecord | undefined): number | undefined {
	if (!record || record.missed) return dueAt(record);
	const step = Math.min(Math.max(record.streak, 1), CHECK_DAYS.length) - 1;
	return record.lastAt + CHECK_DAYS[step] * DAY;
}

export interface Tally {
	seen: number;
	correct: number;
	/** 一度でも解いた問題の数 */
	covered: number;
	/** 収録している問題の数 */
	total: number;
}

export function tally(questions: QuestionMeta[], progress: Progress): Tally {
	const t: Tally = { seen: 0, correct: 0, covered: 0, total: questions.length };
	for (const q of questions) {
		const r = progress.records[q.id];
		if (!r) continue;
		t.seen += r.seen;
		t.correct += r.correct;
		t.covered += 1;
	}
	return t;
}

/** まだ解いていなければ undefined */
export const accuracy = (t: Pick<Tally, "seen" | "correct">) =>
	t.seen === 0 ? undefined : t.correct / t.seen;

/**
 * 苦手の度合いを見積もる正答率。解いた数が少ないと 1 問の結果で大きく振れるので、
 * 「正解 1・不正解 1」を足して 50% に寄せる。
 */
export const smoothedAccuracy = (t: Pick<Tally, "seen" | "correct">) =>
	(t.correct + 1) / (t.seen + 2);

export interface TopicPriority {
	genre: GenreId;
	topic: TopicId;
	/** 本番の全体に占める、この分野の出題の割合 */
	share: number;
	tally: Tally;
	/** 出題の割合 × 間違える割合。大きいほど、正解を増やせる余地が大きい */
	score: number;
}

/** 解いたことのある分野を、伸びしろの大きい順に返す */
export function topicPriorities(
	questions: QuestionMeta[],
	progress: Progress,
	shareOf: (genre: GenreId, topic: TopicId) => number,
): TopicPriority[] {
	const groups = new Map<string, QuestionMeta[]>();
	for (const q of questions) {
		const key = `${q.genre}/${q.topic}`;
		groups.set(key, [...(groups.get(key) ?? []), q]);
	}
	return [...groups.values()]
		.map((group) => {
			const { genre, topic } = group[0];
			const t = tally(group, progress);
			const share = shareOf(genre, topic);
			return {
				genre,
				topic,
				share,
				tally: t,
				score: share * (1 - smoothedAccuracy(t)),
			};
		})
		.filter((p) => p.share > 0 && p.tally.seen > p.tally.correct)
		.sort((a, b) => b.score - a.score);
}
