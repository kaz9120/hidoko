import { useState } from "react";
import { useNavigate } from "react-router";
import { toast } from "takibi-design-system";
import { selectPlan } from "./coach";
import {
	addSession,
	applyAnswer,
	type Progress,
	type QuizMode,
} from "./progress";
import { QUESTION_INDEX } from "./question-index";
import { loadedQuestion, loadQuestions } from "./questions";
import {
	chooseOption,
	createSession,
	type QuizRequest,
	revealsAtEnd,
	selectQuestions,
} from "./quiz";
import { goalStore, progressStore, sessionStore } from "./store";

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

/**
 * 出題を作って始める。ids を渡すと、その問題だけで始める（間違えた問題の解き直しなど）。
 * 条件に合う問題がなければ false
 */
async function startQuiz(request: QuizRequest, ids?: string[]) {
	const now = Date.now();
	const questions = await loadQuestions(
		ids ?? select(request, now).map((q) => q.id),
	);
	if (questions.length === 0) return false;
	sessionStore.set(createSession(request, questions, Date.now()));
	return true;
}

/** 出題を始めて、問題の画面へ移る。問題を読み込む間は pending が true になる */
export function useStartQuiz() {
	const navigate = useNavigate();
	const [pending, setPending] = useState(false);
	const start = async (request: QuizRequest, ids?: string[]) => {
		if (pending) return;
		setPending(true);
		try {
			if (await startQuiz(request, ids)) navigate("/quiz");
			else toast.add({ title: "条件に合う問題がありません" });
		} catch {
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

export function answerCurrent(chosen: string | null) {
	const session = sessionStore.get();
	if (!session || session.finishedAt) return;
	const item = session.items[session.index];
	if (!revealsAtEnd(session)) {
		if (item.chosen !== undefined) return;
		const question = loadedQuestion(item.questionId);
		if (question) {
			progressStore.update((p) =>
				applyAnswer(p, question.id, chosen === question.answer, Date.now()),
			);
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
	progressStore.update((p) => {
		const answered: Progress = revealsAtEnd(session)
			? graded.reduce(
					(acc, g) => applyAnswer(acc, g.question.id, g.correct, now),
					p,
				)
			: p;
		return addSession(answered, {
			at: now,
			mode: session.mode,
			total: graded.length,
			correct: graded.filter((g) => g.correct).length,
		});
	});
	sessionStore.set({ ...session, finishedAt: now });
}

export const MODE_LABELS: Record<QuizMode, string> = {
	plan: "今日の学習",
	quick: "おまかせ",
	train: "ジャンル別",
	weak: "苦手克服",
	review: "復習",
	mock: "模試",
};
