import { fill } from "app-kit/copy";
import { CheckIcon, FlameIcon } from "lucide-react";
import { useCopy, useLocale } from "~/lib/locale";
import type { Progress } from "~/lib/progress";
import { activeDays, addDays, currentStreak } from "~/lib/streak";

/** 続けて解いた日数と、今日までの 7 日間に解いた日。1 問でも解けば、その日は続いたことになる */
export function StreakWeek({
	days,
	today,
}: {
	days: Progress["days"];
	/** 画面の準備ができるまでは undefined */
	today: string | undefined;
}) {
	const { streak: text } = useCopy();
	const weekday = new Intl.DateTimeFormat(useLocale(), {
		weekday: "short",
		timeZone: "UTC",
	});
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
								? fill(text.days, { days: streak })
								: total > 0
									? fill(text.total, { days: total })
									: text.first}
					</p>
					{doneToday ? (
						<p className="text-fg-muted text-sm">{text.doneToday}</p>
					) : (
						streak > 0 && (
							<p className="text-fg-muted text-sm">
								{fill(text.keepGoing, { days: streak + 1 })}
							</p>
						)
					)}
				</div>
			</div>
			<ol aria-label={text.week} className="grid grid-cols-7 gap-1">
				{Array.from({ length: 7 }, (_, i) => {
					const day = today && addDays(today, i - 6);
					const done = day !== undefined && isDone(day);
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
								{i === 6
									? text.today
									: day
										? weekday.format(new Date(day))
										: "—"}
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
									{done ? text.done : text.notDone}
								</span>
							</span>
						</li>
					);
				})}
			</ol>
		</div>
	);
}
