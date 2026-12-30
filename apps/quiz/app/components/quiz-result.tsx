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
import { genreById } from "~/lib/genres";
import { highlightsOf } from "~/lib/highlights";
import { MODE_LABELS } from "~/lib/progress";
import { loadedQuestion } from "~/lib/questions";
import type { QuizSession } from "~/lib/quiz";
import { useStartQuiz } from "~/lib/quiz-actions";
import { goalStore, progressStore } from "~/lib/store";

export function QuizResult({ session }: { session: QuizSession }) {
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
					{MODE_LABELS[session.mode]}の結果
				</h1>
				<p className="font-semibold text-4xl text-fg-strong">
					{correct}
					<span className="text-fg-muted text-xl">/{results.length}問正解</span>
				</p>
				<p className="text-fg-muted text-sm">
					正答率{" "}
					{percent(results.length ? correct / results.length : undefined)}
					{session.mode === "mock" &&
						` ・ ${minutes}分（本番の速さでは${Math.round((results.length * SECONDS_PER_QUESTION) / 60)}分）`}
				</p>
				{session.mode === "challenge" && rival !== undefined && (
					<p className="mt-2 font-semibold text-fg-strong text-lg">
						{compareScore(correct, rival)}
						<span className="block font-normal text-fg text-sm">
							相手は{rival}問、あなたは{correct}問正解でした。
						</span>
					</p>
				)}
				{verdict && (
					<p
						className={`mt-2 font-semibold text-lg ${verdict.passed ? "text-success" : "text-danger"}`}
					>
						{verdict.passed
							? "合格の基準を満たしました"
							: "合格の基準に届きませんでした"}
						{verdict.short.length > 0 && (
							<span className="block font-normal text-fg text-sm">
								{EXAM.passPerGenre}点に届かなかった領域：
								{verdict.short.map((g) => genreById(g).name).join("、")}
							</span>
						)}
					</p>
				)}
			</div>

			<div className="flex flex-col gap-4 empty:hidden">
				<HighlightList items={highlights} />
				{today > 0 && today < goal.daily && (
					<Progress
						label={`今日の目標まであと${goal.daily - today}問`}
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
						間違えた{missed.length}問を解き直す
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
					次の問題を解く
				</Button>
				<Button onClick={() => navigate("/")} size="lg" variant="ghost">
					ホームへ戻る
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
					ジャンルごとの正解
				</h2>
				<GenreBreakdown results={results} />
			</section>

			{missed.length > 0 && (
				<section className="flex flex-col gap-4">
					<h2 className="font-semibold text-fg-strong text-lg">
						間違えた問題と解説
					</h2>
					<QuestionList
						items={missed.map((m) => ({
							question: m.question,
							note: m.chosen ? `選んだ答え: ${m.chosen}` : "わからない",
						}))}
					/>
				</section>
			)}
		</main>
	);
}
