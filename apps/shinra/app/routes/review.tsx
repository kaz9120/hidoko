import { useState } from "react";
import { useNavigate } from "react-router";
import {
	Button,
	EmptyState,
	EmptyStateActions,
	EmptyStateDescription,
	EmptyStateTitle,
	ToggleGroup,
	ToggleGroupItem,
} from "takibi-design-system";
import { QuestionList } from "~/components/question-list";
import { dueAt, isDue } from "~/lib/progress";
import { QUESTIONS, questionById } from "~/lib/questions";
import { startQuiz, startWith } from "~/lib/quiz-actions";
import { pageMeta } from "~/lib/site";
import { progressStore, useNow } from "~/lib/store";

export const meta = () =>
	pageMeta("復習", "間違えた問題と、あとで見る問題を復習します。");

const REVIEW_COUNT = 20;

function dueLabel(due: number, now: number) {
	if (due <= now) return "復習の時期です";
	const days = Math.ceil((due - now) / (24 * 60 * 60 * 1000));
	return `次の復習は${days}日後`;
}

export default function Review() {
	const navigate = useNavigate();
	const progress = progressStore.use();
	const [view, setView] = useState("missed");
	const now = useNow();

	const missed = QUESTIONS.flatMap((question) => {
		const due = dueAt(progress.records[question.id]);
		return due === undefined ? [] : [{ question, due }];
	}).sort((a, b) => a.due - b.due);
	const dueCount = missed.filter((m) =>
		isDue(progress.records[m.question.id], now),
	).length;
	const bookmarked = progress.bookmarks.flatMap((id) => {
		const question = questionById(id);
		return question ? [{ question }] : [];
	});

	return (
		<div className="flex flex-col gap-6">
			<div className="space-y-1">
				<h1 className="font-semibold text-2xl text-fg-strong">復習</h1>
				<p className="text-fg-muted text-sm">
					間違えた問題は、正解するたびに1日、3日、7日、14日、30日と間を空けて出ます。
				</p>
			</div>

			<ToggleGroup
				aria-label="表示する問題"
				onValueChange={(v) => {
					if (v[0]) setView(v[0]);
				}}
				size="lg"
				value={[view]}
				variant="segmented"
			>
				<ToggleGroupItem value="missed">
					間違えた問題 {missed.length}
				</ToggleGroupItem>
				<ToggleGroupItem value="bookmarks">
					あとで見る {bookmarked.length}
				</ToggleGroupItem>
			</ToggleGroup>

			{view === "missed" &&
				(missed.length === 0 ? (
					<EmptyState>
						<EmptyStateTitle>間違えた問題はまだありません</EmptyStateTitle>
						<EmptyStateDescription>
							問題を解くと、間違えたものがここに残ります。
						</EmptyStateDescription>
						<EmptyStateActions>
							<Button
								onClick={() => {
									if (startQuiz({ mode: "quick", count: 10 }))
										navigate("/quiz");
								}}
							>
								10問を解く
							</Button>
						</EmptyStateActions>
					</EmptyState>
				) : (
					<>
						{dueCount > 0 ? (
							<Button
								onClick={() => {
									if (startQuiz({ mode: "review", count: REVIEW_COUNT }))
										navigate("/quiz");
								}}
								size="lg"
							>
								{Math.min(dueCount, REVIEW_COUNT)}問を復習する
							</Button>
						) : (
							<p className="text-fg-muted text-sm">
								いま復習する時期の問題はありません。
							</p>
						)}
						<QuestionList
							items={missed.map((m) => ({
								question: m.question,
								note: dueLabel(m.due, now),
							}))}
						/>
					</>
				))}

			{view === "bookmarks" &&
				(bookmarked.length === 0 ? (
					<EmptyState>
						<EmptyStateTitle>あとで見る問題はまだありません</EmptyStateTitle>
						<EmptyStateDescription>
							問題の右上のしおりを押すと、ここに残ります。
						</EmptyStateDescription>
					</EmptyState>
				) : (
					<>
						<Button
							onClick={() => {
								if (
									startWith(
										{ mode: "review", count: bookmarked.length },
										bookmarked.map((b) => b.question),
									)
								)
									navigate("/quiz");
							}}
							size="lg"
						>
							{bookmarked.length}問を解く
						</Button>
						<QuestionList items={bookmarked} />
					</>
				))}
		</div>
	);
}
