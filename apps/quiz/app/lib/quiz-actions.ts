import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { toast } from "takibi-design-system";
import type { Change } from "./changes";
import { selectPlan } from "./coach";
import { dayKey } from "./exam";
import { QUESTION_INDEX } from "./question-index";
import { loadedQuestion, loadQuestions } from "./questions";
import {
	chooseOption,
	createSession,
	type QuizRequest,
	revealsAtEnd,
	type SessionStart,
	selectQuestions,
} from "./quiz";
import { goalStore, progressStore, sessionStore } from "./store";
import { commit } from "./sync";

const select = (request: QuizRequest, now: number) =>
	request.mode === "plan"
		? selectPlan(
				request.count,
				QUESTION_INDEX,
				progressStore.get(),
				goalStore.get(),
				now,
			)
		: selectQuestions(request, QUESTION_INDEX, progressStore.get(), now);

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
		ids ?? select(request, now).map((q) => q.id),
	);
	if (!isActive()) return "cancelled";
	if (questions.length === 0) return "empty";
	const startedAt = Date.now();
	sessionStore.set({
		...createSession(request, questions, startedAt),
		before: startOf(startedAt),
	});
	return "started";
}

/** 出題を始めて、問題の画面へ移る。問題を読み込む間は pending が true になる */
export function useStartQuiz() {
	const navigate = useNavigate();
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
			if (result === "started") navigate("/quiz");
			if (result === "empty") {
				if (request.mode === "review") navigate("/review");
				toast.add({
					title:
						request.mode === "review"
							? "いま復習する時期の問題はありません"
							: "条件に合う問題がありません",
				});
			}
		} catch {
			if (!mounted.current) return;
			toast.add({
				title: "問題を読み込めませんでした",
				description: "通信を確かめて、もう一度押してください",
			});
		} finally {
			setPending(false);
		}
	};
	return { start, pending };
}

const answerOf = (
	questionId: string,
	correct: boolean,
	at: number,
): Change => ({
	type: "answer",
	questionId,
	correct,
	at,
	day: dayKey(at),
});

export function answerCurrent(chosen: string | null) {
	const session = sessionStore.get();
	if (!session || session.finishedAt) return;
	const item = session.items[session.index];
	if (!revealsAtEnd(session)) {
		if (item.chosen !== undefined) return;
		const question = loadedQuestion(item.questionId);
		if (question) {
			commit(answerOf(question.id, chosen === question.answer, Date.now()));
		}
	}
	sessionStore.set(chooseOption(session, chosen));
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
			? graded.map((g) => answerOf(g.question.id, g.correct, now))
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
}
