import { ArrowLeftIcon, ArrowRightIcon, FlameIcon, XIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import {
	Button,
	EmptyState,
	EmptyStateActions,
	EmptyStateTitle,
	Progress,
} from "takibi-design-system";
import { LoadState } from "~/components/load-state";
import { QuestionCard } from "~/components/question-card";
import { QuizResult } from "~/components/quiz-result";
import { Sparks } from "~/components/sparks";
import { WikiPanel } from "~/components/wiki-panel";
import { SECONDS_PER_QUESTION } from "~/lib/exam";
import { correctRun, isRunMilestone } from "~/lib/highlights";
import { MODE_LABELS } from "~/lib/progress";
import { loadedQuestion } from "~/lib/questions";
import { type QuizSession, revealsAtEnd } from "~/lib/quiz";
import { answerCurrent, finishQuiz, moveTo } from "~/lib/quiz-actions";
import { pageMeta } from "~/lib/site";
import { progressStore, sessionStore, useHydrated } from "~/lib/store";
import { commit } from "~/lib/sync";
import { useQuestions } from "~/lib/use-questions";

export const meta = () => [
	...pageMeta("問題"),
	{ name: "robots", content: "noindex" },
];

export default function Quiz() {
	const navigate = useNavigate();
	const session = sessionStore.use();
	const hydrated = useHydrated();

	if (!hydrated) return null;
	if (!session) {
		return (
			<main className="flex min-h-dvh items-center justify-center bg-surface text-fg">
				<EmptyState>
					<EmptyStateTitle>解いている問題はありません</EmptyStateTitle>
					<EmptyStateActions>
						<Button onClick={() => navigate("/")}>ホームへ戻る</Button>
					</EmptyStateActions>
				</EmptyState>
			</main>
		);
	}
	return <Loaded key={session.startedAt} session={session} />;
}

/** 途中で閉じて開き直したときは、先に問題を読み込む */
function Loaded({ session }: { session: QuizSession }) {
	const { state, retry } = useQuestions(session.items.map((i) => i.questionId));
	if (state !== "ready") {
		return (
			<main className="flex min-h-dvh items-center justify-center bg-surface text-fg">
				<LoadState onRetry={retry} state={state} />
			</main>
		);
	}
	return session.finishedAt ? (
		<QuizResult session={session} />
	) : (
		<Playing session={session} />
	);
}

function Playing({ session }: { session: QuizSession }) {
	const navigate = useNavigate();
	const progress = progressStore.use();
	const { index, items } = session;
	const item = items[index];
	const question = loadedQuestion(item.questionId);
	const atEnd = revealsAtEnd(session);
	const answered = item.chosen !== undefined;
	const revealed = answered && !atEnd;
	const isLast = index === items.length - 1;
	const feedbackRef = useRef<HTMLDivElement>(null);

	const next = () => (isLast ? finishQuiz() : moveTo(index + 1));

	// biome-ignore lint/correctness/useExhaustiveDependencies: 問題が替わったときだけ先頭へ戻す
	useEffect(() => {
		window.scrollTo({ top: 0 });
	}, [index]);

	// 小さい画面では解説が選択肢の下に隠れるので、答えたら見える位置まで送る
	useEffect(() => {
		if (!revealed) return;
		feedbackRef.current?.scrollIntoView({ block: "nearest" });
	}, [revealed]);

	useEffect(() => {
		const onKey = (e: KeyboardEvent) => {
			if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
			const option = items[index].options[Number(e.key) - 1];
			if (option) answerCurrent(option);
		};
		window.addEventListener("keydown", onKey);
		return () => window.removeEventListener("keydown", onKey);
	}, [items, index]);

	if (!question) {
		// 収録から外れた問題が、保存した出題に残っている
		return (
			<main className="flex min-h-dvh items-center justify-center bg-surface text-fg">
				<EmptyState>
					<EmptyStateTitle>この問題は見つかりませんでした</EmptyStateTitle>
					<EmptyStateActions>
						<Button onClick={next}>次へ進む</Button>
					</EmptyStateActions>
				</EmptyState>
			</main>
		);
	}

	const isCorrect = item.chosen === question.answer;
	const run = correctRun(
		items
			.slice(0, index + 1)
			.map((i) =>
				i.chosen === undefined
					? undefined
					: i.chosen === loadedQuestion(i.questionId)?.answer,
			),
	);

	return (
		<div className="flex min-h-dvh flex-col bg-surface text-fg">
			<header className="sticky top-0 z-10 border-line-subtle border-b bg-surface">
				<div className="mx-auto flex h-14 w-full max-w-narrow items-center gap-3 px-4">
					<Button
						aria-label="中断してホームへ戻る"
						onClick={() => navigate("/")}
						size="icon"
						variant="ghost"
					>
						<XIcon />
					</Button>
					<Progress
						aria-label="進み具合"
						className="flex-1"
						size="sm"
						value={((index + (answered ? 1 : 0)) / items.length) * 100}
					/>
					<span className="shrink-0 text-fg-muted text-sm tabular-nums">
						{index + 1}/{items.length}
					</span>
					{atEnd && (
						<Remaining
							limit={items.length * SECONDS_PER_QUESTION}
							since={session.startedAt}
						/>
					)}
				</div>
			</header>

			<main className="mx-auto flex w-full max-w-narrow flex-1 flex-col gap-6 px-4 pt-5 pb-32">
				<h1 className="sr-only">
					{MODE_LABELS[session.mode]} {index + 1}問目
				</h1>
				<QuestionCard
					bookmarked={progress.bookmarks.includes(question.id)}
					chosen={item.chosen}
					onChoose={answerCurrent}
					onToggleBookmark={() =>
						commit({
							type: "bookmark",
							questionId: question.id,
							on: !progress.bookmarks.includes(question.id),
						})
					}
					options={item.options}
					question={question}
					revealed={revealed}
				/>
				<div aria-live="polite" className="scroll-mb-28" ref={feedbackRef}>
					{revealed && (
						<div className="space-y-2">
							<p
								className={`font-semibold text-lg ${isCorrect ? "text-success" : "text-danger"}`}
							>
								{isCorrect ? "正解です" : `正解は「${question.answer}」です`}
							</p>
							{isCorrect && isRunMilestone(run) && (
								<p className="motion-flare relative flex w-fit items-center gap-1.5 rounded-md bg-surface-raised px-3 py-1.5 font-semibold text-fg-strong text-sm">
									<Sparks />
									<FlameIcon
										aria-hidden="true"
										className="size-4 text-chart-1"
									/>
									{run}問続けて正解
								</p>
							)}
							<p className="text-base text-fg">{question.explanation}</p>
						</div>
					)}
				</div>
				{revealed && (
					<WikiPanel
						article={question.article}
						key={question.id}
						related={question.related}
					/>
				)}
			</main>

			<div className="fixed inset-x-0 bottom-0 z-10 border-line-subtle border-t bg-surface-raised pb-[env(safe-area-inset-bottom)]">
				<div className="mx-auto flex w-full max-w-narrow gap-3 px-4 py-3">
					{atEnd && index > 0 && (
						<Button
							aria-label="前の問題へ"
							className="size-11"
							onClick={() => moveTo(index - 1)}
							size="icon"
							variant="secondary"
						>
							<ArrowLeftIcon />
						</Button>
					)}
					{answered || atEnd ? (
						<Button
							className="flex-1"
							onClick={() => {
								if (!answered) answerCurrent(null);
								next();
							}}
							size="lg"
							variant={answered ? "primary" : "secondary"}
						>
							{isLast
								? atEnd
									? "採点する"
									: "結果を見る"
								: answered
									? "次の問題へ"
									: "わからないので次へ"}
							<ArrowRightIcon />
						</Button>
					) : (
						<Button
							className="flex-1"
							onClick={() => answerCurrent(null)}
							size="lg"
							variant="secondary"
						>
							わからない
						</Button>
					)}
				</div>
			</div>
		</div>
	);
}

/** 模試の残り時間。過ぎても続けられるように、止めずに超えた時間を出す */
function Remaining({ since, limit }: { since: number; limit: number }) {
	const [now, setNow] = useState(() => Date.now());
	useEffect(() => {
		const timer = setInterval(() => setNow(Date.now()), 1000);
		return () => clearInterval(timer);
	}, []);
	const left = Math.round(limit - (now - since) / 1000);
	const seconds = Math.abs(left);
	return (
		<span
			className={`shrink-0 text-sm tabular-nums ${left < 0 ? "text-danger" : "text-fg-muted"}`}
		>
			{left < 0 ? "超過" : "残り"}
			{Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
		</span>
	);
}
