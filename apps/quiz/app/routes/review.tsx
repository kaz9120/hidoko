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
import { dueAt } from "~/lib/progress";
import { metaById, QUESTION_INDEX } from "~/lib/question-index";
import { loadedQuestion } from "~/lib/questions";
import { useStartQuiz } from "~/lib/quiz-actions";
import { pageMeta } from "~/lib/site";
import { progressStore, useNow } from "~/lib/store";
import { useQuestions } from "~/lib/use-questions";

export const meta = () =>
	pageMeta("復習", "間違えた問題と、あとで見る問題を復習します。");

const REVIEW_COUNT = 20;
/** 一覧に一度に並べる数 */
const PAGE = 50;

function dueLabel(due: number, now: number) {
	if (due <= now) return "復習の時期です";
	const days = Math.ceil((due - now) / (24 * 60 * 60 * 1000));
	return `次の復習は${days}日後`;
}

export default function Review() {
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
					あとで見る {bookmarks.length}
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
								disabled={pending}
								onClick={() => start({ mode: "quick", count: 10 })}
							>
								10問を解く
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
								{Math.min(dueCount, REVIEW_COUNT)}問を復習する
							</Button>
						) : (
							<p className="text-fg-muted text-sm">
								いま復習する時期の問題はありません。
							</p>
						)}
						<Questions
							items={missed.map((m) => ({
								id: m.id,
								note: dueLabel(m.due, now),
							}))}
							key="missed"
						/>
					</>
				))}

			{view === "bookmarks" &&
				(bookmarks.length === 0 ? (
					<EmptyState>
						<EmptyStateTitle>あとで見る問題はまだありません</EmptyStateTitle>
						<EmptyStateDescription>
							問題の右上のしおりを押すと、ここに残ります。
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
							{bookmarks.length}問を解く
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
					続きを表示する（残り{items.length - limit}問）
				</Button>
			)}
		</>
	);
}
