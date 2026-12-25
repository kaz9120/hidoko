import {
	addSession,
	applyAnswer,
	type Progress,
	type QuizMode,
} from "./progress";
import { QUESTIONS, type Question, questionById } from "./questions";
import {
	chooseOption,
	createSession,
	type QuizRequest,
	revealsAtEnd,
	selectQuestions,
} from "./quiz";
import { progressStore, sessionStore } from "./store";

/** 出題を作って始める。条件に合う問題がなければ false */
export function startQuiz(request: QuizRequest): boolean {
	const now = Date.now();
	const selected = selectQuestions(
		request,
		QUESTIONS,
		progressStore.get(),
		now,
	);
	return startWith(request, selected);
}

/** 決まった問題だけで始める（間違えた問題の解き直しなど） */
export function startWith(request: QuizRequest, selected: Question[]): boolean {
	if (selected.length === 0) return false;
	sessionStore.set(createSession(request, selected, Date.now()));
	return true;
}

export function answerCurrent(chosen: string | null) {
	const session = sessionStore.get();
	if (!session || session.finishedAt) return;
	const item = session.items[session.index];
	if (!revealsAtEnd(session)) {
		if (item.chosen !== undefined) return;
		const question = questionById(item.questionId);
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
		const question = questionById(item.questionId);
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
	quick: "おまかせ",
	train: "ジャンル別",
	weak: "苦手克服",
	review: "復習",
	mock: "模試",
};
