import { fill } from "app-kit/copy";
import { useCopy, useLocale } from "~/lib/locale";
import type { Progress } from "~/lib/progress";
import {
	activeDays,
	addDays,
	currentStreak,
	longestStreak,
} from "~/lib/streak";

const WEEKS = 16;

/** 濃さの段。1 日の目標に対して、どれだけ解いたかで決める */
const LEVELS = [
	{ id: "none", className: "bg-surface-sunken" },
	{ id: "half", className: "bg-chart-1/35" },
	{ id: "below", className: "bg-chart-1/65" },
	{ id: "met", className: "bg-chart-1" },
] as const;

const levelOf = (seen: number, daily: number) =>
	seen === 0 ? 0 : seen < daily / 2 ? 1 : seen < daily ? 2 : 3;

/** 続けた日数と、16 週間の日ごとの解いた数。縦が日曜から土曜、右端が今週 */
export function StudyCalendar({
	days,
	today,
	daily,
}: {
	days: Progress["days"];
	today: string;
	/** 1 日の目標の数 */
	daily: number;
}) {
	const { calendar, common } = useCopy();
	const format = new Intl.DateTimeFormat(useLocale(), {
		month: "short",
		day: "numeric",
		timeZone: "UTC",
	});
	const label = (day: string) => format.format(new Date(day));
	const start = addDays(today, -new Date(today).getUTCDay() - (WEEKS - 1) * 7);
	const recent = activeDays(days).filter((day) => day >= start);
	return (
		<div className="flex flex-col gap-4">
			<dl className="grid grid-cols-3 gap-3">
				{[
					[calendar.current, currentStreak(days, today)],
					[calendar.longest, longestStreak(days)],
					[calendar.total, activeDays(days).length],
				].map(([name, value]) => (
					<div className="flex flex-col gap-1" key={name}>
						<dt className="text-fg-muted text-xs">{name}</dt>
						<dd className="font-semibold text-fg-strong text-xl">
							{value}
							{calendar.unit && (
								<span className="font-normal text-fg-muted text-sm">
									{" "}
									{calendar.unit}
								</span>
							)}
						</dd>
					</div>
				))}
			</dl>
			<div
				aria-label={fill(calendar.summary, {
					weeks: WEEKS,
					days: recent.length,
				})}
				className="grid grid-flow-col grid-rows-7 gap-0.5"
				role="img"
				style={{ gridTemplateColumns: `repeat(${WEEKS}, minmax(0, 1fr))` }}
			>
				{Array.from({ length: WEEKS * 7 }, (_, i) => {
					const day = addDays(start, i);
					if (day > today) return null;
					const seen = days?.[day]?.seen ?? 0;
					return (
						<span
							className={`h-5 rounded-sm ${LEVELS[levelOf(seen, daily)].className} ${day === today ? "outline-2 outline-line-strong -outline-offset-2" : ""}`}
							key={day}
							title={`${label(day)} ${fill(common.questions, { count: seen })}`}
						/>
					);
				})}
			</div>
			<div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-fg-muted text-xs">
				<span>{fill(calendar.since, { date: label(start) })}</span>
				<ul className="flex flex-wrap gap-x-3 gap-y-1">
					{LEVELS.map((level) => (
						<li className="flex items-center gap-1" key={level.id}>
							<span
								aria-hidden="true"
								className={`size-3 rounded-sm ${level.className}`}
							/>
							{calendar.levels[level.id]}
						</li>
					))}
				</ul>
			</div>
		</div>
	);
}
