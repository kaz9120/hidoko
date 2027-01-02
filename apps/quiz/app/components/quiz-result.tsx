import { fill } from "app-kit/copy";
import { useEffect, useMemo } from "react";
import { Button } from "takibi-design-system";
import { AnswerConstellation } from "~/components/answer-constellation";
import { GenreBreakdown } from "~/components/genre-breakdown";
import { HighlightList } from "~/components/highlight-list";
import { QuestionList } from "~/components/question-list";
import { SendChallenge } from "~/components/send-challenge";
import { TabBar } from "~/components/tab-bar";
import { compareScore } from "~/lib/challenge";
import { examVerdict } from "~/lib/coach";
import { EXAM, SECONDS_PER_QUESTION } from "~/lib/exam";
import { highlightsOf } from "~/lib/highlights";
import { useCopy } from "~/lib/locale";
import { QUESTION_INDEX } from "~/lib/question-index";
import { loadedQuestion } from "~/lib/questions";
import { nextRequest, type QuizSession } from "~/lib/quiz";
import { useStartQuiz } from "~/lib/quiz-actions";
import { progressStore } from "~/lib/store";

export function QuizResult({ session }: { session: QuizSession }) {
	const copy = useCopy();
	const text = copy.result;
	const { start, pending } = useStartQuiz();
	const results = session.items.flatMap((item) => {
		const question = loadedQuestion(item.questionId);
		return question
			? [
					{
						question,
						genre: question.genre,
						chosen: item.chosen,
						inReview: item.inReview,
						correct: item.chosen === question.answer,
					},
				]
			: [];
	});
	const correct = results.filter((r) => r.correct).length;
	const missed = results.filter((r) => !r.correct);
	// 間違えた問題があれば、星座の代わりに、その問題だけをもう一度問いから見せる
	const isRecap = session.mode !== "mock" && missed.length > 0;
	const verdict = session.mode === "mock" ? examVerdict(results) : undefined;
	const progress = progressStore.use();
	const finishedAt = session.finishedAt ?? session.startedAt;
	const highlights = highlightsOf({
		copy,
		before: session.before,
		finishedAt,
		results: results.map((r) => ({
			questionId: r.question.id,
			correct: r.correct,
		})),
		progress,
	});
	const minutes = Math.round((finishedAt - session.startedAt) / 60_000);

	const { rival } = session.request;
	const next = useMemo(
		() => nextRequest(session, QUESTION_INDEX, progress, Date.now()),
		[session, progress],
	);
	const stars = useMemo(
		() =>
			session.items.flatMap((item) => {
				const question = loadedQuestion(item.questionId);
				return question
					? [
							{
								id: question.id,
								answer: question.answer,
								correct: item.chosen === question.answer,
							},
						]
					: [];
			}),
		[session.items],
	);

	useEffect(() => {
		window.scrollTo({ top: 0 });
	}, []);

	return (
		<main className="isolate overflow-x-clip text-fg">
			<div className="mx-auto flex w-full max-w-narrow flex-col gap-10 px-5 pb-[calc(6rem+env(safe-area-inset-bottom))]">
				<section className="relative flex min-h-[calc(100dvh-4rem-env(safe-area-inset-bottom))] flex-col gap-4 pb-4">
					<h1 className="sr-only">
						{fill(text.title, { mode: copy.modes[session.mode] })}
					</h1>
					{!isRecap && (
						<div className="flex flex-2 flex-col pt-4">
							<AnswerConstellation stars={stars} />
						</div>
					)}
					<div
						className={`flex flex-col gap-2 text-center ${isRecap ? "pt-8 pb-2" : ""}`}
					>
						<p className="font-semibold text-6xl text-fg-strong tracking-tight">
							{correct}
							<span className="text-fg text-xl tracking-normal">
								{fill(text.score, { total: results.length })}
							</span>
						</p>
						{session.mode === "challenge" && rival !== undefined && (
							<p className="font-semibold text-fg-strong text-lg">
								{compareScore(copy, correct, rival)}
							</p>
						)}
						{verdict && (
							<p
								className={`font-semibold text-lg ${verdict.passed ? "text-success" : "text-danger"}`}
							>
								{verdict.passed ? text.passed : text.failed}
								{verdict.short.length > 0 && (
									<span className="block font-normal text-fg text-sm">
										{fill(text.short, {
											points: EXAM.passPerGenre,
											names: verdict.short
												.map((g) => copy.genres[g].name)
												.join(copy.common.listSeparator),
										})}
									</span>
								)}
							</p>
						)}
						{session.mode === "mock" && (
							<p className="text-fg-muted text-sm">
								{fill(text.time, {
									minutes,
									pace: Math.round(
										(results.length * SECONDS_PER_QUESTION) / 60,
									),
								})}
							</p>
						)}
						<HighlightList items={highlights} />
					</div>
					{isRecap && (
						<div className="flex flex-col gap-3">
							<h2 className="font-semibold text-base text-fg-strong">
								{fill(
									missed.every((m) => m.inReview) ? text.stays : text.added,
									{
										count: missed.length,
									},
								)}
							</h2>
							<QuestionList
								isRecap
								items={missed.map(({ question }) => ({ question }))}
							/>
						</div>
					)}
					{/* 一覧が長くても、次の問題をすぐ始められるように、下のタブのすぐ上に置いておく */}
					<div className="sticky bottom-[calc(4rem+env(safe-area-inset-bottom))] mt-auto flex flex-col gap-2.5 bg-surface pt-3 pb-4">
						<Button
							className="h-15 rounded-lg font-semibold text-lg"
							disabled={pending}
							onClick={() => start(next)}
							size="lg"
						>
							{fill(text.next, { count: next.count })}
						</Button>
						<div className="flex items-center gap-2.5">
							{missed.length > 0 && (
								<Button
									className="h-13 min-w-0 flex-1 rounded-lg px-2 font-semibold"
									disabled={pending}
									onClick={() =>
										start(
											{ mode: "review", count: missed.length },
											missed.map((m) => m.question.id),
										)
									}
									size="lg"
									variant="secondary"
								>
									{fill(text.retry, { count: missed.length })}
								</Button>
							)}
							<SendChallenge
								results={results.map((r) => ({
									questionId: r.question.id,
									correct: r.correct,
								}))}
								rival={session.mode === "challenge" ? rival : undefined}
							/>
						</div>
					</div>
				</section>

				{/* ほかの出題は 1 ジャンルが 1、2 問なので、割合を出しても読み取れることがない */}
				{session.mode === "mock" && (
					<section className="flex flex-col gap-4">
						<h2 className="font-semibold text-fg-strong text-lg">
							{text.bySubject}
						</h2>
						<GenreBreakdown results={results} />
					</section>
				)}

				{!isRecap && missed.length > 0 && (
					<section className="flex flex-col gap-4">
						<h2 className="font-semibold text-fg-strong text-lg">
							{text.missed}
						</h2>
						<QuestionList
							items={missed.map((m) => ({
								question: m.question,
								note: m.chosen
									? fill(text.chose, { answer: m.chosen })
									: text.dontKnow,
							}))}
						/>
					</section>
				)}
			</div>
			<TabBar />
		</main>
	);
}
