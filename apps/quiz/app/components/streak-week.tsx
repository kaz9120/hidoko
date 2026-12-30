import { CheckIcon, FlameIcon } from "lucide-react";
import type { Progress } from "~/lib/progress";
import { activeDays, addDays, currentStreak } from "~/lib/streak";

const WEEKDAYS = ["日", "月", "火", "水", "木", "金", "土"];

/** 続けて解いた日数と、今日までの 7 日間に解いた日。1 問でも解けば、その日は続いたことになる */
export function StreakWeek({
	days,
	today,
}: {
	days: Progress["days"];
	/** 画面の準備ができるまでは undefined */
	today: string | undefined;
}) {
	const streak = today ? currentStreak(days, today) : 0;
	const isDone = (day: string) => (days?.[day]?.seen ?? 0) > 0;
	const doneToday = today !== undefined && isDone(today);
	const total = activeDays(days).length;
	return (
		<div className="flex flex-col gap-3">
			<div className="flex items-center gap-3">
				<FlameIcon
					aria-hidden="true"
					className={`size-7 shrink-0 ${doneToday ? "fill-current text-chart-1" : "text-fg-muted"}`}
				/>
				<div>
					<p className="font-semibold text-fg-strong text-lg">
						{!today
							? "—"
							: streak > 0
								? `${streak}日連続`
								: total > 0
									? `合計${total}日`
									: "今日が1日目"}
					</p>
					<p className="text-fg-muted text-sm">
						{!today
							? "—"
							: doneToday
								? "今日の分は解きました"
								: streak > 0
									? `今日1問でも解くと${streak + 1}日連続です`
									: "1問でも解くと、連続日数を数え始めます"}
					</p>
				</div>
			</div>
			<ol aria-label="この7日間" className="grid grid-cols-7 gap-1">
				{Array.from({ length: 7 }, (_, i) => {
					const day = today && addDays(today, i - 6);
					const done = day !== undefined && isDone(day);
					const weekday = day && WEEKDAYS[new Date(day).getUTCDay()];
					return (
						<li
							className="flex flex-col items-center gap-1.5 text-xs"
							// biome-ignore lint/suspicious/noArrayIndexKey: 位置が日を表す
							key={i}
						>
							<span
								className={
									i === 6 ? "font-semibold text-fg-strong" : "text-fg-muted"
								}
							>
								{i === 6 ? "今日" : (weekday ?? "—")}
							</span>
							<span
								className={`flex size-7 items-center justify-center rounded-full ${
									done
										? "bg-chart-1 text-fg-on-brand"
										: i === 6
											? "border-2 border-line-strong border-dashed"
											: "bg-surface-sunken"
								}`}
							>
								{done && <CheckIcon aria-hidden="true" className="size-4" />}
								<span className="sr-only">
									{done ? "解いた" : "解いていない"}
								</span>
							</span>
						</li>
					);
				})}
			</ol>
		</div>
	);
}
