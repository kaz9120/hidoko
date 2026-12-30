import { Link as RouterLink } from "react-router";
import { Button, Link, Progress } from "takibi-design-system";
import { forecast } from "~/lib/coach";
import { dayKey, daysUntil } from "~/lib/exam";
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
			aria-label="今日の学習"
			className="flex flex-col gap-4 rounded-lg border border-line-subtle bg-surface-raised p-5 shadow-card"
		>
			<StreakWeek
				days={progress.days}
				today={hydrated ? dayKey(now) : undefined}
			/>
			<div className="flex items-end justify-between gap-4 border-line-subtle border-t pt-4">
				<div>
					<p className="text-fg-muted text-sm">
						{!hydrated || days > 0
							? "試験まで"
							: days === 0
								? "試験当日"
								: "試験は終了"}
					</p>
					<p className="font-semibold text-2xl text-fg-strong">
						{!hydrated ? "—" : days > 0 ? `${days}日` : "おつかれさまです"}
					</p>
				</div>
				<div className="text-right">
					<p className="text-fg-muted text-sm">予想得点の目安</p>
					<p className="font-semibold text-2xl text-fg-strong">
						{Math.round(total)}
						<span className="text-base text-fg-muted">
							{" "}
							/ 目標{goal.target}点
						</span>
					</p>
				</div>
			</div>
			<Progress
				label={
					today >= goal.daily
						? `今日の目標を達成（${today}問）`
						: `今日 ${today}/${goal.daily}問`
				}
				value={Math.min(100, (today / goal.daily) * 100)}
			/>
			<div className="flex flex-col gap-2">
				<Button
					disabled={pending}
					onClick={() => onStart({ mode: "plan", count: SESSION })}
					size="lg"
				>
					{today >= goal.daily
						? `もう${SESSION}問解く`
						: `今日の学習を${SESSION}問解く`}
				</Button>
				{today === 0 && (
					<Button
						disabled={pending}
						onClick={() => onStart({ mode: "plan", count: SHORT_SESSION })}
						size="lg"
						variant="ghost"
					>
						{SHORT_SESSION}問だけ解く
					</Button>
				)}
			</div>
			<Link
				className="self-center text-sm"
				render={<RouterLink to="/goal" />}
				variant="muted"
			>
				目標と領域ごとの予想を見る
			</Link>
		</section>
	);
}
