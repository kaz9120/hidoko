import { fill } from "app-kit/copy";
import { Link as RouterLink } from "react-router";
import { Button, Link, Progress } from "takibi-design-system";
import { forecast } from "~/lib/coach";
import { dayKey, daysUntil } from "~/lib/exam";
import { useCopy, useLocalePath } from "~/lib/locale";
import { QUESTION_INDEX } from "~/lib/question-index";
import type { QuizRequest } from "~/lib/quiz";
import { goalStore, progressStore, useHydrated, useNow } from "~/lib/store";
import { StreakWeek } from "./streak-week";

const SESSION = 20;
/** 時間のない日でも続けられるように、短く終わる数 */
const SHORT_SESSION = 5;

/** 続けた日数、試験までの日数、予想得点、今日の進み具合と、今日の学習を始めるボタン */
export function PlanCard({
	onStart,
	pending,
}: {
	onStart: (request: QuizRequest) => void;
	pending: boolean;
}) {
	const { plan, modes } = useCopy();
	const path = useLocalePath();
	const goal = goalStore.use();
	const progress = progressStore.use();
	const now = useNow();
	// 作った日の日数が HTML に残っているので、画面の準備ができるまで日数を出さない
	const hydrated = useHydrated();
	const days = daysUntil(goal.examDate, now);
	const { total } = forecast(QUESTION_INDEX, progress, goal);
	const today = progress.days?.[dayKey(now)]?.seen ?? 0;

	return (
		<section
			aria-label={modes.plan}
			className="flex flex-col gap-4 rounded-lg border border-line-subtle bg-surface-raised p-5 shadow-card"
		>
			<StreakWeek
				days={progress.days}
				today={hydrated ? dayKey(now) : undefined}
			/>
			<div className="flex items-end justify-between gap-4 border-line-subtle border-t pt-4">
				<div>
					<p className="text-fg-muted text-sm">{plan.untilExam}</p>
					<p className="font-semibold text-2xl text-fg-strong">
						{!hydrated
							? "—"
							: days > 0
								? fill(plan.days, { days })
								: days === 0
									? plan.examToday
									: plan.examOver}
					</p>
				</div>
				<div className="text-right">
					<p className="text-fg-muted text-sm">{plan.forecast}</p>
					<p className="font-semibold text-2xl text-fg-strong">
						{Math.round(total)}
						<span className="text-base text-fg-muted">
							{" "}
							{fill(plan.target, { target: goal.target })}
						</span>
					</p>
				</div>
			</div>
			<Progress
				label={
					today >= goal.daily
						? fill(plan.todayDone, { done: today })
						: fill(plan.today, { done: today, goal: goal.daily })
				}
				value={Math.min(100, (today / goal.daily) * 100)}
			/>
			<div className="flex flex-col gap-2">
				<Button
					disabled={pending}
					onClick={() => onStart({ mode: "plan", count: SESSION })}
					size="lg"
				>
					{fill(today >= goal.daily ? plan.more : plan.start, {
						count: SESSION,
					})}
				</Button>
				{today === 0 && (
					<Button
						disabled={pending}
						onClick={() => onStart({ mode: "plan", count: SHORT_SESSION })}
						size="lg"
						variant="ghost"
					>
						{fill(plan.short, { count: SHORT_SESSION })}
					</Button>
				)}
			</div>
			<Link
				className="self-center text-sm"
				render={<RouterLink to={path("/goal")} />}
				variant="muted"
			>
				{plan.goalLink}
			</Link>
		</section>
	);
}
