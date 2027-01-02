import type { Goal } from "./coach";
import { EXAM } from "./exam";
import { EXAM_GENRE_IDS } from "./genres";
import {
	type AnswerRecord,
	addSession,
	applyAnswer,
	EMPTY_PROGRESS,
	mergeProgress,
	type Progress,
	QUIZ_MODES,
	type SessionSummary,
	setBookmark,
} from "./progress";

/**
 * 成績への変更。端末とサーバーが同じ applyChange を同じ順に当てるので、どちらも同じ成績になる。
 * 成績そのものではなく変更を送ると、2 台で別々に解いても、あとから送ったほうで上書きされない。
 */
export type Change =
	| {
			type: "answer";
			questionId: string;
			correct: boolean;
			at: number;
			day: string;
			/** 選択肢を見る前に思い出せなかったときだけ false */
			recalled?: false;
	  }
	| { type: "session"; session: SessionSummary }
	| { type: "bookmark"; questionId: string; on: boolean }
	| { type: "goal"; goal: Goal }
	/** ログインする前や、前の URL で解いた成績を足す */
	| { type: "import"; progress: Progress; goal: Goal | null }
	| { type: "reset" };

/** 送る変更。同じ変更が 2 度届いても 1 度だけ当てるように、id を付ける */
export type SentChange = Change & { id: string };

export interface StudyState {
	progress: Progress;
	/** 決めていなければ null */
	goal: Goal | null;
}

export interface Account {
	id: string;
	email: string | null;
}

export interface SyncResponse {
	revision: number;
	/** 端末の成績がアカウントと違うときだけ入る */
	state?: StudyState;
}

/** 1 回に送る変更の数。サーバーは、これより多いと受け取らない */
export const MAX_CHANGES = 100;

export const EMPTY_STATE: StudyState = { progress: EMPTY_PROGRESS, goal: null };

export function applyChange(state: StudyState, change: Change): StudyState {
	const { progress, goal } = state;
	switch (change.type) {
		case "answer":
			return {
				goal,
				progress: applyAnswer(
					progress,
					change.questionId,
					change.correct,
					change.at,
					change.day,
					change.recalled,
				),
			};
		case "session":
			return { goal, progress: addSession(progress, change.session) };
		case "bookmark":
			return {
				goal,
				progress: setBookmark(progress, change.questionId, change.on),
			};
		case "goal":
			return { progress, goal: change.goal };
		case "import":
			return {
				progress: mergeProgress(progress, change.progress),
				goal: goal ?? change.goal,
			};
		case "reset":
			return EMPTY_STATE;
	}
}

// ここから下は、外から届いた値を確かめて読む。形の合わないものは捨てる。

const isObject = (v: unknown): v is Record<string, unknown> =>
	typeof v === "object" && v !== null && !Array.isArray(v);

const isCount = (v: unknown): v is number =>
	Number.isSafeInteger(v) && (v as number) >= 0;

const isQuestionId = (v: unknown): v is string =>
	typeof v === "string" && /^[a-z0-9-]{1,40}$/.test(v);

const isDay = (v: unknown): v is string =>
	typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);

function parseSession(v: unknown): SessionSummary | undefined {
	if (!isObject(v)) return undefined;
	const { at, total, correct } = v;
	const mode = QUIZ_MODES.find((m) => m === v.mode);
	return mode && isCount(at) && isCount(total) && isCount(correct)
		? { at, mode, total, correct }
		: undefined;
}

function parseRecord(v: unknown): AnswerRecord | undefined {
	if (!isObject(v)) return undefined;
	const { seen, correct, streak, missed, first, lastAt, day } = v;
	return isCount(seen) && isCount(correct) && isCount(streak) && isCount(lastAt)
		? {
				seen,
				correct,
				streak,
				missed: missed === true,
				...(typeof first === "boolean" ? { first } : {}),
				lastAt,
				...(isDay(day) ? { day } : {}),
			}
		: undefined;
}

const parseEntries = <T>(
	v: unknown,
	isKey: (key: string) => boolean,
	parse: (value: unknown) => T | undefined,
): Record<string, T> =>
	Object.fromEntries(
		Object.entries(isObject(v) ? v : {}).flatMap(([key, value]) => {
			const parsed = isKey(key) ? parse(value) : undefined;
			return parsed ? [[key, parsed] as const] : [];
		}),
	);

export function parseProgress(v: unknown): Progress {
	if (!isObject(v)) return EMPTY_PROGRESS;
	return {
		records: parseEntries(v.records, isQuestionId, parseRecord),
		sessions: (Array.isArray(v.sessions) ? v.sessions : []).flatMap(
			(s) => parseSession(s) ?? [],
		),
		bookmarks: (Array.isArray(v.bookmarks) ? v.bookmarks : []).filter(
			isQuestionId,
		),
		days: parseEntries(v.days, isDay, (day) =>
			isObject(day) && isCount(day.seen) && isCount(day.correct)
				? { seen: day.seen, correct: day.correct }
				: undefined,
		),
	};
}

export function parseGoal(v: unknown): Goal | null {
	if (!isObject(v) || !isCount(v.target) || !isCount(v.daily)) return null;
	const { baseline } = v;
	const scores = EXAM_GENRE_IDS.map((id) =>
		isObject(baseline) ? baseline[id] : undefined,
	);
	return {
		target: v.target,
		daily: v.daily,
		examDate: isDay(v.examDate) ? v.examDate : EXAM.date,
		...(scores.every(isCount)
			? {
					baseline: Object.fromEntries(
						EXAM_GENRE_IDS.map((id, i) => [id, scores[i]]),
					) as Goal["baseline"],
				}
			: {}),
	};
}

export function parseChange(v: unknown): SentChange | undefined {
	if (!isObject(v)) return undefined;
	const { id } = v;
	if (typeof id !== "string" || !/^[\w-]{8,64}$/.test(id)) return undefined;
	switch (v.type) {
		case "answer": {
			const { questionId, correct, at, day, recalled } = v;
			return isQuestionId(questionId) &&
				typeof correct === "boolean" &&
				isCount(at) &&
				isDay(day)
				? {
						id,
						type: "answer",
						questionId,
						correct,
						at,
						day,
						...(recalled === false ? { recalled } : {}),
					}
				: undefined;
		}
		case "session": {
			const session = parseSession(v.session);
			return session && { id, type: "session", session };
		}
		case "bookmark":
			return isQuestionId(v.questionId) && typeof v.on === "boolean"
				? { id, type: "bookmark", questionId: v.questionId, on: v.on }
				: undefined;
		case "goal": {
			const goal = parseGoal(v.goal);
			return goal ? { id, type: "goal", goal } : undefined;
		}
		case "import":
			return {
				id,
				type: "import",
				progress: parseProgress(v.progress),
				goal: parseGoal(v.goal),
			};
		case "reset":
			return { id, type: "reset" };
		default:
			return undefined;
	}
}
