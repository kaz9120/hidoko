import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { toast } from "takibi-design-system";
import { countAnswer, sendAnswers } from "./answer-stats";
import type { Change } from "./changes";
import { dayKey } from "./exam";
import { useCopy, useLocalePath } from "./locale";
import { applyAnswer, intervalDays, memorySteps } from "./progress";
import { QUESTION_INDEX } from "./question-index";
import { loadedQuestion, loadQuestions, type Question } from "./questions";
import {
	chooseOption,
	createSession,
	type QuizRequest,
	revealsAtEnd,
	type SessionStart,
	selectQuestions,
} from "./quiz";
import { progressStore, sessionStore } from "./store";
import { commit } from "./sync";

const startOf = (now: number): SessionStart => {
	const { days, records } = progressStore.get();
	const day = dayKey(now);
	return {
		day,
		seen: days?.[day]?.seen ?? 0,
		covered: Object.keys(records).length,
	};
};

/**
 * 出題を作って始める。ids を渡すと、その問題だけで始める（間違えた問題の解き直しなど）。
 * 読み込みの間に画面を離れたら、再開した問題を上書きしないように、何も変えずに終える。
 */
async function startQuiz(
	request: QuizRequest,
	ids: string[] | undefined,
	isActive: () => boolean,
): Promise<"started" | "empty" | "cancelled"> {
	const now = Date.now();
	const questions = await loadQuestions(
		ids ??
			selectQuestions(request, QUESTION_INDEX, progressStore.get(), now).map(
				(q) => q.id,
			),
	);
	if (!isActive()) return "cancelled";
	if (questions.length === 0) return "empty";
	const startedAt = Date.now();
	sessionStore.set({
		...createSession(
			request,
			questions,
			startedAt,
			// 自分で選んだ問題は、なぜ出たのかが分かっているので、理由を添えない
			request.mode === "review" && !ids ? progressStore.get() : undefined,
		),
		before: startOf(startedAt),
	});
	return "started";
}

/** 出題を始めて、問題の画面へ移る。問題を読み込む間は pending が true になる */
export function useStartQuiz() {
	const navigate = useNavigate();
	const path = useLocalePath();
	const { load } = useCopy();
	const [pending, setPending] = useState(false);
	const mounted = useRef(false);
	useEffect(() => {
		mounted.current = true;
		return () => {
			mounted.current = false;
		};
	}, []);
	const start = async (request: QuizRequest, ids?: string[]) => {
		if (pending) return;
		setPending(true);
		try {
			const result = await startQuiz(request, ids, () => mounted.current);
			if (result === "started") navigate(path("/quiz"));
			if (result === "empty") {
				if (request.mode === "review") navigate(path("/review"));
				toast.add({
					title: request.mode === "review" ? load.noneDue : load.noMatch,
				});
			}
		} catch {
			if (!mounted.current) return;
			toast.add({ title: load.failed, description: load.failedHint });
		} finally {
			setPending(false);
		}
	};
	return { start, pending };
}

/** 成績への変更を作り、全員の正答率にも数える。初めてかを見るので、commit の前に呼ぶ */
function answerOf(
	question: Question,
	correct: boolean,
	at: number,
	slow = false,
): Change {
	const { id } = question;
	countAnswer(question, correct, !progressStore.get().records[id]);
	return {
		type: "answer",
		questionId: id,
		correct,
		at,
		day: dayKey(at),
		...(slow ? { slow } : {}),
	};
}

/** 迷ったことで、次の予定が変わるか。同じ日の 2 回目の正解のように、迷わなくても同じこともある */
function isHeldBack(change: Change): boolean {
	if (change.type !== "answer" || !change.slow || !change.correct) return false;
	const { questionId, at, day } = change;
	const [slow, quick] = [true, false].map(
		(isSlow) =>
			applyAnswer(progressStore.get(), questionId, true, at, day, isSlow)
				.records[questionId],
	);
	return (
		memorySteps(slow) !== memorySteps(quick) ||
		intervalDays(slow) !== intervalDays(quick)
	);
}

export function answerCurrent(chosen: string | null, slow = false) {
	const session = sessionStore.get();
	if (!session || session.finishedAt) return;
	const item = session.items[session.index];
	const inReview = progressStore.get().records[item.questionId]?.missed;
	let heldBack = false;
	if (!revealsAtEnd(session)) {
		if (item.chosen !== undefined) return;
		const question = loadedQuestion(item.questionId);
		if (question) {
			const change = answerOf(
				question,
				chosen === question.answer,
				Date.now(),
				slow,
			);
			heldBack = isHeldBack(change);
			commit(change);
		}
	}
	sessionStore.set(chooseOption(session, chosen, { inReview, slow: heldBack }));
}

export function moveTo(index: number) {
	sessionStore.update((s) =>
		s && index >= 0 && index < s.items.length ? { ...s, index } : s,
	);
}

export function finishQuiz() {
	const session = sessionStore.get();
	if (!session || session.finishedAt) return;
	const now = Date.now();
	const graded = session.items.flatMap((item) => {
		const question = loadedQuestion(item.questionId);
		return question
			? [{ question, correct: item.chosen === question.answer }]
			: [];
	});
	commit(
		...(revealsAtEnd(session)
			? graded.map((g) => answerOf(g.question, g.correct, now))
			: []),
		{
			type: "session",
			session: {
				at: now,
				mode: session.mode,
				total: graded.length,
				correct: graded.filter((g) => g.correct).length,
			},
		},
	);
	sessionStore.set({ ...session, finishedAt: now });
	sendAnswers();
}
