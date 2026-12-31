import { fill } from "app-kit/copy";
import { useState } from "react";
import {
	Button,
	EmptyState,
	EmptyStateActions,
	EmptyStateDescription,
	EmptyStateTitle,
	ToggleGroup,
	ToggleGroupItem,
} from "takibi-design-system";
import { LoadState } from "~/components/load-state";
import { QuestionList } from "~/components/question-list";
import { useCopy } from "~/lib/locale";
import { dueAt } from "~/lib/progress";
import { metaById, QUESTION_INDEX } from "~/lib/question-index";
import { loadedQuestion } from "~/lib/questions";
import { useStartQuiz } from "~/lib/quiz-actions";
import { pageMeta } from "~/lib/site";
import { progressStore, useNow } from "~/lib/store";
import { useQuestions } from "~/lib/use-questions";

export const meta = pageMeta((copy) => copy.review);

const REVIEW_COUNT = 20;
/** 一覧に一度に並べる数 */
const PAGE = 50;

const DAY = 24 * 60 * 60 * 1000;

export default function Review() {
	const { review } = useCopy();
	const { start, pending } = useStartQuiz();
	const progress = progressStore.use();
	const [view, setView] = useState("missed");
	const now = useNow();

	const missed = QUESTION_INDEX.flatMap(({ id }) => {
		const due = dueAt(progress.records[id]);
		return due === undefined ? [] : [{ id, due }];
	}).sort((a, b) => a.due - b.due);
	const dueCount = missed.filter((m) => m.due <= now).length;
	const bookmarks = progress.bookmarks.filter(metaById);

	return (
		<div className="flex flex-col gap-6">
			<h1 className="font-semibold text-2xl text-fg-strong">{review.page}</h1>

			<ToggleGroup
				aria-label={review.show}
				onValueChange={(v) => {
					if (v[0]) setView(v[0]);
				}}
				size="lg"
				value={[view]}
				variant="segmented"
			>
				<ToggleGroupItem value="missed">
					{fill(review.missed, { count: missed.length })}
				</ToggleGroupItem>
				<ToggleGroupItem value="bookmarks">
					{fill(review.saved, { count: bookmarks.length })}
				</ToggleGroupItem>
			</ToggleGroup>

			{view === "missed" &&
				(missed.length === 0 ? (
					<EmptyState>
						<EmptyStateTitle>{review.missedEmpty}</EmptyStateTitle>
						<EmptyStateActions>
							<Button
								disabled={pending}
								onClick={() => start({ mode: "quick", count: 10 })}
							>
								{review.startNew}
							</Button>
						</EmptyStateActions>
					</EmptyState>
				) : (
					<>
						{dueCount > 0 ? (
							<Button
								disabled={pending}
								onClick={() => start({ mode: "review", count: REVIEW_COUNT })}
								size="lg"
							>
								{fill(review.start, {
									count: Math.min(dueCount, REVIEW_COUNT),
								})}
							</Button>
						) : (
							<p className="text-fg-muted text-sm">{review.none}</p>
						)}
						<Questions
							items={missed.map((m) => ({
								id: m.id,
								note:
									m.due <= now
										? review.due
										: fill(review.next, {
												days: Math.ceil((m.due - now) / DAY),
											}),
							}))}
							key="missed"
						/>
					</>
				))}

			{view === "bookmarks" &&
				(bookmarks.length === 0 ? (
					<EmptyState>
						<EmptyStateTitle>{review.savedEmpty}</EmptyStateTitle>
						<EmptyStateDescription>
							{review.savedEmptyHint}
						</EmptyStateDescription>
					</EmptyState>
				) : (
					<>
						<Button
							disabled={pending}
							onClick={() =>
								start({ mode: "review", count: bookmarks.length }, bookmarks)
							}
							size="lg"
						>
							{fill(review.startSaved, { count: bookmarks.length })}
						</Button>
						<Questions
							items={bookmarks.map((id) => ({ id }))}
							key="bookmarks"
						/>
					</>
				))}
		</div>
	);
}

/** 間違えた問題が増えても重くならないように、少しずつ並べる */
function Questions({ items }: { items: { id: string; note?: string }[] }) {
	const { review } = useCopy();
	const [limit, setLimit] = useState(PAGE);
	const shown = items.slice(0, limit);
	const { state, retry } = useQuestions(shown.map((i) => i.id));
	// 続きを読み込む間も、並べ終えた問題と開いた解説を残す
	const [visible, setVisible] = useState(0);
	if (state === "ready" && visible !== limit) setVisible(limit);
	return (
		<>
			<QuestionList
				items={items.slice(0, visible).flatMap(({ id, note }) => {
					const question = loadedQuestion(id);
					return question ? [{ question, note }] : [];
				})}
			/>
			{state !== "ready" && <LoadState onRetry={retry} state={state} />}
			{state === "ready" && items.length > limit && (
				<Button
					className="self-center"
					onClick={() => setLimit((n) => n + PAGE)}
					variant="secondary"
				>
					{fill(review.more, { count: items.length - limit })}
				</Button>
			)}
		</>
	);
}
