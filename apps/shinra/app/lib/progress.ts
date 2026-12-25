import type { GenreId, TopicId } from "./genres";
import type { Question } from "./questions";

const DAY = 24 * 60 * 60 * 1000;

/** 続けて正解した回数ごとの、次に復習するまでの日数。間違えるとすぐ復習に入る */
const INTERVAL_DAYS = [0, 1, 3, 7, 14, 30];

/** 1 問ごとの成績 */
export interface AnswerRecord {
	seen: number;
	correct: number;
	/** 続けて正解した回数。間違えると 0 に戻る */
	streak: number;
	/** 一度でも間違えたか。復習の対象は間違えたことのある問題だけにする */
	missed: boolean;
	lastAt: number;
}

export interface SessionSummary {
	at: number;
	mode: QuizMode;
	total: number;
	correct: number;
}

export type QuizMode = "quick" | "train" | "weak" | "review" | "mock";

export interface Progress {
	records: Record<string, AnswerRecord>;
	/** 新しい順。直近だけを残す */
	sessions: SessionSummary[];
	bookmarks: string[];
}

export const EMPTY_PROGRESS: Progress = {
	records: {},
	sessions: [],
	bookmarks: [],
};

const MAX_SESSIONS = 50;

export function applyAnswer(
	progress: Progress,
	questionId: string,
	isCorrect: boolean,
	now: number,
): Progress {
	const prev = progress.records[questionId];
	return {
		...progress,
		records: {
			...progress.records,
			[questionId]: {
				seen: (prev?.seen ?? 0) + 1,
				correct: (prev?.correct ?? 0) + (isCorrect ? 1 : 0),
				streak: isCorrect ? (prev?.streak ?? 0) + 1 : 0,
				missed: (prev?.missed ?? false) || !isCorrect,
				lastAt: now,
			},
		},
	};
}

export const addSession = (
	progress: Progress,
	session: SessionSummary,
): Progress => ({
	...progress,
	sessions: [session, ...progress.sessions].slice(0, MAX_SESSIONS),
});

export const toggleBookmark = (progress: Progress, id: string): Progress => ({
	...progress,
	bookmarks: progress.bookmarks.includes(id)
		? progress.bookmarks.filter((b) => b !== id)
		: [id, ...progress.bookmarks],
});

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

export interface Tally {
	seen: number;
	correct: number;
	/** 一度でも解いた問題の数 */
	covered: number;
	/** 収録している問題の数 */
	total: number;
}

export function tally(questions: Question[], progress: Progress): Tally {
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
	questions: Question[],
	progress: Progress,
	shareOf: (genre: GenreId, topic: TopicId) => number,
): TopicPriority[] {
	const groups = new Map<string, Question[]>();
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
