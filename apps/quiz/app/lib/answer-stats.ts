import { metaById } from "./question-index";
import type { Question } from "./questions";

/**
 * 問題ごとの正答率を出すために、全員の解答をサーバーで足し合わせる。
 * 誰の解答かは送らない。成績の同期（sync.ts）とは別で、ログインしていなくても送る。
 */
export interface AnswerStat {
	id: string;
	/** 設問と選択肢から作る印。問題を直すと変わり、直す前の数と混ざらない */
	version: string;
	correct: boolean;
	/** この人が初めて解いた問題か */
	first: boolean;
}

/** 1 回に送る数。500 問の模試を 1 回で送れ、sendBeacon の上限（64 KB）にも収まる */
export const MAX_ANSWERS = 500;

/** 解説や出典を直しても変わらない。設問か選択肢を直すと変わる */
export function versionOf(
	q: Pick<Question, "question" | "answer" | "distractors" | "image">,
): string {
	const text = JSON.stringify([
		q.question,
		q.answer,
		[...q.distractors].sort(),
		q.image?.file ?? null,
	]);
	// FNV-1a。同じ問題の版を見分けるだけなので、短くてよい
	let hash = 0x811c9dc5;
	for (let i = 0; i < text.length; i++) {
		hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193);
	}
	return (hash >>> 0).toString(16).padStart(8, "0");
}

export function parseAnswerStat(v: unknown): AnswerStat | undefined {
	if (typeof v !== "object" || v === null) return undefined;
	const { id, version, correct, first } = v as Record<string, unknown>;
	return typeof id === "string" &&
		metaById(id) &&
		typeof version === "string" &&
		/^[0-9a-f]{8}$/.test(version) &&
		typeof correct === "boolean" &&
		typeof first === "boolean"
		? { id, version, correct, first }
		: undefined;
}

let waiting: AnswerStat[] = [];

/** 解答をためる。解いている間は通信しない */
export function countAnswer(
	question: Question,
	correct: boolean,
	first: boolean,
) {
	waiting.push({
		id: question.id,
		version: versionOf(question),
		correct,
		first,
	});
}

/** ためた解答を送る。応答は待たず、届かなければあきらめる */
export function sendAnswers() {
	if (waiting.length === 0) return;
	const answers = waiting.slice(0, MAX_ANSWERS);
	waiting = [];
	navigator.sendBeacon?.(
		"/api/answers",
		new Blob([JSON.stringify({ answers })], { type: "application/json" }),
	);
}

/** 途中で画面を閉じたり離れたりしたときも、そこまでの解答を送る */
export function startAnswerStats() {
	const onVisibility = () => {
		if (document.hidden) sendAnswers();
	};
	document.addEventListener("visibilitychange", onVisibility);
	return () => document.removeEventListener("visibilitychange", onVisibility);
}
