import { fill } from "app-kit/copy";
import { ArrowRightIcon } from "lucide-react";
import type { ComponentProps } from "react";
import { useNavigate } from "react-router";
import {
	Button,
	Menu,
	MenuContent,
	MenuItem,
	MenuShortcut,
	MenuTrigger,
} from "takibi-design-system";
import { Campfire } from "~/components/campfire";
import { KnowledgeSky } from "~/components/knowledge-sky";
import { campfireLevel } from "~/lib/campfire";
import { dayKey, EXAM, SECONDS_PER_QUESTION } from "~/lib/exam";
import { isExamGenreId } from "~/lib/genres";
import { useCopy, useLocale, useLocalePath } from "~/lib/locale";
import { isDue } from "~/lib/progress";
import { QUESTION_INDEX } from "~/lib/question-index";
import { REVIEW_COUNT } from "~/lib/quiz";
import { useStartQuiz } from "~/lib/quiz-actions";
import { pageMeta } from "~/lib/site";
import { progressStore, sessionStore, useHydrated, useNow } from "~/lib/store";
import { activeDays, currentStreak } from "~/lib/streak";

export const meta = pageMeta();

/** おまかせと苦手克服の問題の数 */
const NEW_COUNT = 10;
const MOCK_COUNTS = [50, 100, EXAM.questions];

export default function Home() {
	const copy = useCopy();
	const { home, modes, common, streak: text } = copy;
	const locale = useLocale();
	const navigate = useNavigate();
	const path = useLocalePath();
	const { start, pending } = useStartQuiz();
	const session = sessionStore.use();
	const progress = progressStore.use();
	const now = useNow();
	// 作った日の日付が HTML に残っているので、画面の準備ができるまで今日を決めない
	const today = useHydrated() ? dayKey(now) : undefined;
	const streak = today ? currentStreak(progress.days, today) : 0;
	const total = activeDays(progress.days).length;
	const covered = QUESTION_INDEX.filter((q) => progress.records[q.id]).length;
	const due = QUESTION_INDEX.filter((q) =>
		isDue(progress.records[q.id], now),
	).length;
	// 残りが少なくなったら、出せる数に合わせる。時事は練習で選んだときだけ出す
	const unseen = Math.min(
		QUESTION_INDEX.filter(
			(q) => isExamGenreId(q.genre) && !progress.records[q.id],
		).length,
		NEW_COUNT,
	);
	const questions = (count: number) => fill(common.questions, { count });
	const number = (value: number) => value.toLocaleString(locale);
	const resumable = session && !session.finishedAt ? session : undefined;

	return (
		<div className="flex flex-1 flex-col">
			<h1 className="sr-only">{copy.site.name}</h1>
			{/* 空は、上の見出しの後ろと、画面の左右の端まで広げる。低い画面では、空を縮めて 1 画面に収める */}
			<div className="relative min-h-24 flex-1">
				<div className="absolute -top-16 bottom-0 left-1/2 -z-10 w-screen -translate-x-1/2">
					<KnowledgeSky
						className="inset-0 size-full"
						records={progress.records}
					/>
				</div>
				{today && (
					<Campfire
						className="-inset-x-4 -top-16 -z-10 h-[calc(100%+4rem)] w-[calc(100%+2rem)]"
						level={campfireLevel(progress.days, today)}
					/>
				)}
			</div>

			<div className="flex flex-col gap-4 text-center">
				<div className="min-h-19">
					<p className="font-semibold text-3xl text-fg-strong">
						{!today
							? "\u00a0"
							: streak > 0
								? fill(text.days, { days: streak })
								: total > 0
									? fill(text.total, { days: total })
									: text.first}
					</p>
					{covered > 0 && (
						<p className="text-base text-fg-muted">
							{fill(home.covered, {
								covered: number(covered),
								total: number(QUESTION_INDEX.length),
							})}
						</p>
					)}
				</div>
				{resumable && (
					<Button
						className="h-13"
						onClick={() => navigate(path("/quiz"))}
						size="lg"
						variant="secondary"
					>
						{fill(home.resume, {
							mode: modes[resumable.mode],
							done: resumable.index + 1,
							total: resumable.items.length,
						})}
					</Button>
				)}
				<Button
					className="h-15 rounded-lg font-semibold text-lg"
					disabled={pending}
					onClick={() => start({ mode: "quick", count: NEW_COUNT })}
					size="lg"
				>
					{unseen > 0 ? fill(home.start, { count: unseen }) : copy.train.again}
					<ArrowRightIcon className="size-5" />
				</Button>
				{copy.site.questionLanguage && (
					<p className="text-fg-muted text-sm">{copy.site.questionLanguage}</p>
				)}
				<section aria-label={home.moreWays} className="grid grid-cols-3">
					<Way
						detail={
							due > 0
								? fill(home.missed, { count: Math.min(due, REVIEW_COUNT) })
								: questions(0)
						}
						onClick={() => start({ mode: "review", count: REVIEW_COUNT })}
						title={modes.review}
					/>
					<Way
						detail={
							unseen > 0 ? fill(home.weak, { count: unseen }) : questions(0)
						}
						onClick={() => start({ mode: "weak", count: NEW_COUNT })}
						title={modes.weak}
					/>
					<Menu>
						<MenuTrigger
							render={
								<Way
									detail={fill(home.mockFrom, { count: MOCK_COUNTS[0] })}
									title={modes.mock}
								/>
							}
						/>
						<MenuContent align="end" side="top">
							{MOCK_COUNTS.map((count) => (
								<MenuItem
									className="min-h-11 text-base"
									key={count}
									onClick={() => start({ mode: "mock", count })}
								>
									{questions(count)}
									<MenuShortcut>
										{fill(home.minutes, {
											minutes: Math.round((count * SECONDS_PER_QUESTION) / 60),
										})}
									</MenuShortcut>
								</MenuItem>
							))}
						</MenuContent>
					</Menu>
				</section>
			</div>
		</div>
	);
}

/** おまかせのほかの解き方。主なボタンより目立たせない */
function Way({
	title,
	detail,
	...props
}: { title: string; detail: string } & ComponentProps<"button">) {
	return (
		<button
			className="motion-press-surface flex min-h-15 flex-col items-center justify-center rounded-lg hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-focus"
			type="button"
			{...props}
		>
			<span className="font-semibold text-base text-fg-strong">{title}</span>
			<span className="text-fg-muted text-sm">{detail}</span>
		</button>
	);
}
