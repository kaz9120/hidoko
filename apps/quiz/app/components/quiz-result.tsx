import { fill } from "app-kit/copy";
import { useEffect } from "react";
import { useNavigate } from "react-router";
import { Button, Progress } from "takibi-design-system";
import { GenreBreakdown } from "~/components/genre-breakdown";
import { HighlightList } from "~/components/highlight-list";
import { QuestionList } from "~/components/question-list";
import { ReportLink } from "~/components/report-link";
import { SendChallenge } from "~/components/send-challenge";
import { percent } from "~/components/share-bar";
import { compareScore } from "~/lib/challenge";
import { examVerdict } from "~/lib/coach";
import { dayKey, EXAM, SECONDS_PER_QUESTION } from "~/lib/exam";
import { highlightsOf } from "~/lib/highlights";
import { useCopy, useLocalePath } from "~/lib/locale";
import { loadedQuestion } from "~/lib/questions";
import type { QuizSession } from "~/lib/quiz";
import { useStartQuiz } from "~/lib/quiz-actions";
import { goalStore, progressStore } from "~/lib/store";

export function QuizResult({ session }: { session: QuizSession }) {
	const copy = useCopy();
	const text = copy.result;
	const path = useLocalePath();
	const navigate = useNavigate();
	const { start, pending } = useStartQuiz();
	const results = session.items.flatMap((item) => {
		const question = loadedQuestion(item.questionId);
		return question
			? [
					{
						question,
						genre: question.genre,
						chosen: item.chosen,
						correct: item.chosen === question.answer,
					},
				]
			: [];
	});
	const correct = results.filter((r) => r.correct).length;
	const missed = results.filter((r) => !r.correct);
	const verdict = session.mode === "mock" ? examVerdict(results) : undefined;
	const progress = progressStore.use();
	const goal = goalStore.use();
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
		goal,
	});
	const today = progress.days?.[dayKey(finishedAt)]?.seen ?? 0;
	const minutes = Math.round((finishedAt - session.startedAt) / 60_000);

	const { rival } = session.request;

	useEffect(() => {
		window.scrollTo({ top: 0 });
	}, []);

	return (
		<main className="mx-auto flex min-h-dvh w-full max-w-narrow flex-col gap-10 px-4 pt-8 pb-12 text-fg">
			<div className="flex flex-col gap-1">
				<h1 className="text-fg-muted text-sm">
					{fill(text.title, { mode: copy.modes[session.mode] })}
				</h1>
				<p className="font-semibold text-4xl text-fg-strong">
					{correct}
					<span className="text-fg-muted text-xl">
						{fill(text.score, { total: results.length })}
					</span>
				</p>
				<p className="text-fg-muted text-sm">
					{fill(text.accuracy, {
						rate: percent(
							results.length ? correct / results.length : undefined,
						),
					})}
					{session.mode === "mock" &&
						` · ${fill(text.time, {
							minutes,
							pace: Math.round((results.length * SECONDS_PER_QUESTION) / 60),
						})}`}
				</p>
				{session.mode === "challenge" && rival !== undefined && (
					<p className="mt-2 font-semibold text-fg-strong text-lg">
						{compareScore(copy, correct, rival)}
						<span className="block font-normal text-fg text-sm">
							{fill(text.versus, { rival, score: correct })}
						</span>
					</p>
				)}
				{verdict && (
					<p
						className={`mt-2 font-semibold text-lg ${verdict.passed ? "text-success" : "text-danger"}`}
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
			</div>

			<div className="flex flex-col gap-4 empty:hidden">
				<HighlightList items={highlights} />
				{today > 0 && today < goal.daily && (
					<Progress
						label={fill(text.toGoal, { count: goal.daily - today })}
						value={(today / goal.daily) * 100}
					/>
				)}
			</div>

			<div className="flex flex-col gap-2.5 sm:flex-row">
				{missed.length > 0 && (
					<Button
						disabled={pending}
						onClick={() =>
							start(
								{ mode: "review", count: missed.length },
								missed.map((m) => m.question.id),
							)
						}
						size="lg"
					>
						{fill(text.retry, { count: missed.length })}
					</Button>
				)}
				<Button
					disabled={pending}
					onClick={() =>
						start(
							// 挑戦状の問題は解き終えたので、続きはおまかせで出す
							session.mode === "challenge"
								? { mode: "quick", count: 10 }
								: session.request,
						)
					}
					size="lg"
					variant={missed.length > 0 ? "secondary" : "primary"}
				>
					{text.next}
				</Button>
				<Button onClick={() => navigate(path("/"))} size="lg" variant="ghost">
					{copy.common.backHome}
				</Button>
			</div>

			<div className="flex flex-col gap-4">
				<SendChallenge
					results={results.map((r) => ({
						questionId: r.question.id,
						correct: r.correct,
					}))}
					rival={session.mode === "challenge" ? rival : undefined}
				/>
				<ReportLink />
			</div>

			<section className="flex flex-col gap-4">
				<h2 className="font-semibold text-fg-strong text-lg">
					{text.bySubject}
				</h2>
				<GenreBreakdown results={results} />
			</section>

			{missed.length > 0 && (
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
		</main>
	);
}
