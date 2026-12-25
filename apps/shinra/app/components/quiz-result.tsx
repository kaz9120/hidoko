import { useEffect } from "react";
import { useNavigate } from "react-router";
import { Button } from "takibi-design-system";
import { GenreBreakdown } from "~/components/genre-breakdown";
import { QuestionList } from "~/components/question-list";
import { percent } from "~/components/share-bar";
import { questionById } from "~/lib/questions";
import type { QuizSession } from "~/lib/quiz";
import { MODE_LABELS, startQuiz, startWith } from "~/lib/quiz-actions";

export function QuizResult({ session }: { session: QuizSession }) {
	const navigate = useNavigate();
	const results = session.items.flatMap((item) => {
		const question = questionById(item.questionId);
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
				</p>
			</div>

			<div className="flex flex-col gap-2.5 sm:flex-row">
				{missed.length > 0 && (
					<Button
						onClick={() =>
							startWith(
								{ mode: "review", count: missed.length },
								missed.map((m) => m.question),
							)
						}
						size="lg"
					>
						間違えた{missed.length}問を解き直す
					</Button>
				)}
				<Button
					onClick={() => {
						if (!startQuiz(session.request)) navigate("/review");
					}}
					size="lg"
					variant={missed.length > 0 ? "secondary" : "primary"}
				>
					次の問題を解く
				</Button>
				<Button onClick={() => navigate("/")} size="lg" variant="ghost">
					ホームへ戻る
				</Button>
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
