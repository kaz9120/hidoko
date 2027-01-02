import { Fill, fill } from "app-kit/copy";
import {
	ArrowLeftIcon,
	ArrowRightIcon,
	BookmarkIcon,
	FlameIcon,
	XIcon,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import {
	Button,
	EmptyState,
	EmptyStateActions,
	EmptyStateTitle,
	Progress,
} from "takibi-design-system";
import { AnswerCard } from "~/components/answer-card";
import { Buzzer } from "~/components/buzzer";
import { LoadState } from "~/components/load-state";
import { QuestionCard } from "~/components/question-card";
import { questionImageUrl } from "~/components/question-figure";
import { QuizResult } from "~/components/quiz-result";
import { Sparks } from "~/components/sparks";
import { MAX_DOTS, type Step, StepDots } from "~/components/step-dots";
import { WikiPanel } from "~/components/wiki-panel";
import { SECONDS_PER_QUESTION } from "~/lib/exam";
import { correctRun, isRunMilestone } from "~/lib/highlights";
import { useCopy, useLocalePath } from "~/lib/locale";
import { preloadImage, preloadText } from "~/lib/preload";
import { loadedQuestion, type Question } from "~/lib/questions";
import { type QuizSession, revealsAtEnd } from "~/lib/quiz";
import { answerCurrent, buzz, finishQuiz, moveTo } from "~/lib/quiz-actions";
import { pageMeta } from "~/lib/site";
import { progressStore, sessionStore, useHydrated } from "~/lib/store";
import { commit } from "~/lib/sync";
import { useQuestions } from "~/lib/use-questions";
import { preloadSummary } from "~/lib/wikipedia";

const quizMeta = pageMeta((copy) => ({ page: copy.quiz.page }));
export const meta = (args: Parameters<typeof quizMeta>[0]) => [
	...quizMeta(args),
	{ name: "robots", content: "noindex" },
];

export default function Quiz() {
	const { quiz, common } = useCopy();
	const path = useLocalePath();
	const navigate = useNavigate();
	const session = sessionStore.use();
	const hydrated = useHydrated();

	if (!hydrated) return null;
	if (!session) {
		return (
			<main className="flex min-h-dvh items-center justify-center bg-surface text-fg">
				<EmptyState>
					<EmptyStateTitle>{quiz.none}</EmptyStateTitle>
					<EmptyStateActions>
						<Button onClick={() => navigate(path("/"))}>
							{common.backHome}
						</Button>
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

function preloadQuestion(question: Question) {
	const { id, image, answer, distractors, explanation, related } = question;
	if (image) preloadImage(questionImageUrl(id));
	preloadText(question.question + answer, 700);
	preloadText(
		[question.question, answer, ...distractors, explanation, ...related].join(
			"",
		),
	);
}

function Playing({ session }: { session: QuizSession }) {
	const { quiz, modes, buzz: buzzCopy } = useCopy();
	const path = useLocalePath();
	const navigate = useNavigate();
	const progress = progressStore.use();
	const { index, items } = session;
	const item = items[index];
	const question = loadedQuestion(item.questionId);
	const atEnd = revealsAtEnd(session);
	const answered = item.chosen !== undefined;
	const revealed = answered && !atEnd;
	const isLast = index === items.length - 1;
	// 早押しで、答えが浮かぶのを待っている間
	const waiting = item.stop === null && !answered;
	const typed = useRef(0);
	const onType = useCallback((count: number) => {
		typed.current = count;
	}, []);
	// 2 度押ししたときに、下から出た選択肢や「わからない」を押したことにしない
	const [settling, setSettling] = useState(false);
	useEffect(() => {
		if (!settling) return;
		const timer = setTimeout(() => setSettling(false), 350);
		return () => clearTimeout(timer);
	}, [settling]);
	const answerRef = useRef<HTMLDivElement>(null);
	const nextRef = useRef<HTMLButtonElement>(null);
	const headingRef = useRef<HTMLHeadingElement>(null);

	// 答えたらすぐ解説を読めて、次の問題もすぐ出るように、先に読んでおく
	const article = atEnd ? undefined : question?.article;
	const nextId = items[index + 1]?.questionId;
	useEffect(() => {
		if (article) preloadSummary(article);
	}, [article]);
	useEffect(() => {
		const upcoming = nextId ? loadedQuestion(nextId) : undefined;
		if (upcoming) preloadQuestion(upcoming);
	}, [nextId]);

	const press = useCallback(() => {
		buzz(typed.current);
		setSettling(true);
		// 押したボタンは消えるので、キーボードで選択肢へ進めるように、見出しへ移す
		headingRef.current?.focus({ preventScroll: true });
	}, []);

	const next = () => (isLast ? finishQuiz() : moveTo(index + 1));

	// biome-ignore lint/correctness/useExhaustiveDependencies: 問題が替わったときだけ先頭へ戻す
	useEffect(() => {
		window.scrollTo({ top: 0 });
		// 「次へ」は「わからない」に変わるので、続けて Enter を押しても答えたことにならないようにする
		if (document.activeElement === nextRef.current)
			headingRef.current?.focus({ preventScroll: true });
	}, [index]);

	// 画像のある問題では答えが下に隠れるので、答えたら見える位置まで送る
	useEffect(() => {
		if (!revealed) return;
		answerRef.current?.scrollIntoView({ block: "nearest" });
		// 選んだ選択肢は消えるので、キーボードで続けて進めるように、次へのボタンへ移す
		nextRef.current?.focus({ preventScroll: true });
	}, [revealed]);

	useEffect(() => {
		const onKey = (e: KeyboardEvent) => {
			if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
			if (waiting) {
				// ボタンに移っているときのスペースは、そのボタンを押す
				if (e.key !== " " || e.target instanceof HTMLButtonElement) return;
				e.preventDefault();
				press();
				return;
			}
			const option = items[index].options[Number(e.key) - 1];
			if (option && !settling) answerCurrent(option);
		};
		window.addEventListener("keydown", onKey);
		return () => window.removeEventListener("keydown", onKey);
	}, [items, index, waiting, settling, press]);

	if (!question) {
		// 収録から外れた問題が、保存した出題に残っている
		return (
			<main className="flex min-h-dvh items-center justify-center bg-surface text-fg">
				<EmptyState>
					<EmptyStateTitle>{quiz.missing}</EmptyStateTitle>
					<EmptyStateActions>
						<Button onClick={next}>{quiz.next}</Button>
					</EmptyStateActions>
				</EmptyState>
			</main>
		);
	}

	const isCorrect = item.chosen === question.answer;
	const results = items.map((i) =>
		i.chosen === undefined
			? undefined
			: i.chosen === loadedQuestion(i.questionId)?.answer,
	);
	const run = correctRun(results.slice(0, index + 1));
	const steps = results.map((correct, i): Step => {
		if (correct === undefined) return i === index ? "current" : "ahead";
		if (atEnd) return i === index ? "current" : "answered";
		return correct ? "correct" : "wrong";
	});
	const bookmarked = progress.bookmarks.includes(question.id);
	return (
		<div className="isolate flex min-h-dvh flex-col bg-surface text-fg">
			<header className="sticky top-0 z-10 bg-surface">
				<div className="mx-auto flex h-15 w-full max-w-narrow items-center gap-2 px-2">
					<Button
						aria-label={quiz.quit}
						className="size-11"
						onClick={() => navigate(path("/"))}
						size="icon"
						variant="ghost"
					>
						<XIcon className="size-5" />
					</Button>
					{items.length <= MAX_DOTS ? (
						<StepDots label={quiz.progress} steps={steps} />
					) : (
						<>
							<Progress
								aria-label={quiz.progress}
								// 次の問題へ進んだあとまで、バーが伸び続けないようにする
								className="flex-1 [&_[data-slot=progress-indicator]]:duration-150!"
								size="sm"
								value={((index + (answered ? 1 : 0)) / items.length) * 100}
							/>
							<span className="shrink-0 text-fg-muted text-sm tabular-nums">
								{index + 1}/{items.length}
							</span>
						</>
					)}
					{atEnd && (
						<Remaining
							limit={items.length * SECONDS_PER_QUESTION}
							since={session.startedAt}
						/>
					)}
					<Button
						aria-label={quiz.save}
						aria-pressed={bookmarked}
						className="size-11"
						onClick={() =>
							commit({
								type: "bookmark",
								questionId: question.id,
								on: !bookmarked,
							})
						}
						size="icon"
						variant="ghost"
					>
						<BookmarkIcon
							className={`size-5 ${bookmarked ? "fill-current text-brand" : ""}`}
						/>
					</Button>
				</div>
			</header>

			<main
				className={`mx-auto flex w-full max-w-narrow flex-1 flex-col gap-4 px-5 pt-5 ${waiting ? "pb-72" : "pb-48"} ${settling ? "pointer-events-none" : ""}`}
			>
				<h1 className="sr-only" ref={headingRef} tabIndex={-1}>
					{fill(quiz.number, {
						mode: modes[session.mode],
						number: index + 1,
					})}
				</h1>
				<p aria-live="polite" className="sr-only">
					{revealed &&
						(isCorrect ? (
							quiz.correct
						) : (
							<Fill
								text={quiz.answer}
								values={{ answer: <span lang="ja">{question.answer}</span> }}
							/>
						))}
				</p>
				{revealed ? (
					<div className="flex flex-col gap-4">
						<AnswerCard
							answerRef={answerRef}
							chosen={item.chosen ?? null}
							key={question.id}
							question={question}
						/>
						{isCorrect && isRunMilestone(run) && (
							<p className="motion-flare relative flex w-fit items-center gap-1.5 rounded-md bg-surface-raised px-3 py-1.5 font-semibold text-fg-strong text-sm">
								<Sparks />
								<FlameIcon aria-hidden="true" className="size-4 text-chart-1" />
								{fill(quiz.run, { count: run })}
							</p>
						)}
						<WikiPanel
							article={question.article}
							key={`wiki-${question.id}`}
							related={question.related}
						/>
					</div>
				) : (
					<QuestionCard
						chosen={item.chosen}
						key={question.id}
						onChoose={answerCurrent}
						onType={onType}
						options={item.options}
						question={question}
						stop={item.stop}
					/>
				)}
			</main>

			<div className="pointer-events-none fixed inset-x-0 bottom-0 z-10 pb-[env(safe-area-inset-bottom)]">
				<div
					className={`absolute inset-x-0 bottom-0 -z-10 bg-linear-to-t from-surface via-surface to-transparent ${waiting ? "h-72" : "h-36"}`}
				/>
				{waiting && (
					<div className="pointer-events-auto flex justify-center pb-4">
						<Buzzer label={buzzCopy.press} onPress={press} />
					</div>
				)}
				<div
					className={`mx-auto flex w-full max-w-narrow gap-3 px-5 pt-3 pb-6 ${settling ? "" : "pointer-events-auto"}`}
				>
					{atEnd && index > 0 && (
						<Button
							aria-label={quiz.previous}
							className="size-13 rounded-lg"
							onClick={() => moveTo(index - 1)}
							size="icon"
							variant="secondary"
						>
							<ArrowLeftIcon />
						</Button>
					)}
					{answered || atEnd ? (
						<Button
							className="h-13 flex-1 rounded-lg font-semibold"
							onClick={() => {
								if (!answered) answerCurrent(null);
								next();
							}}
							ref={nextRef}
							size="lg"
							variant={answered ? "primary" : "secondary"}
						>
							{isLast
								? atEnd
									? quiz.grade
									: quiz.results
								: answered
									? quiz.next
									: quiz.skip}
							<ArrowRightIcon />
						</Button>
					) : (
						<Button
							className="h-13 flex-1 rounded-lg font-semibold"
							onClick={() => answerCurrent(null)}
							// 答えたあとの「次へ」と同じボタンが使い回されるので、ここにも付けないと届かない
							ref={nextRef}
							size="lg"
							variant="secondary"
						>
							{quiz.dontKnow}
						</Button>
					)}
				</div>
			</div>
		</div>
	);
}

/** 模試の残り時間。過ぎても続けられるように、止めずに超えた時間を出す */
function Remaining({ since, limit }: { since: number; limit: number }) {
	const { quiz } = useCopy();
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
			{fill(left < 0 ? quiz.timeOver : quiz.timeLeft, {
				time: `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`,
			})}
		</span>
	);
}
