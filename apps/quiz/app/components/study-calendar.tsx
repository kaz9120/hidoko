import { fill } from "app-kit/copy";
import { useCopy, useLocale } from "~/lib/locale";
import type { Progress } from "~/lib/progress";
import { activeDays, addDays, longestStreak } from "~/lib/streak";

/** 画面の幅に収まる分だけが見える */
const WEEKS = 30;

/** 濃さの段。1 日に 1 問、10 問、30 問から */
const LEVELS = [
	"bg-surface-sunken",
	"bg-chart-1/35",
	"bg-chart-1/65",
	"bg-chart-1",
];

const levelOf = (seen: number) =>
	seen === 0 ? 0 : seen < 10 ? 1 : seen < 30 ? 2 : 3;

/** 最も長く続いた日数、解いた日の数と、日ごとの解いた数。縦が日曜から土曜、右端が今週 */
export function StudyCalendar({
	days,
	today,
}: {
	days: Progress["days"];
	today: string;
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
			<dl className="grid grid-cols-2 gap-3">
				{[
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
			{/* 右端の今週から左へ並べ、幅に収まらない週は、折り返した先で隠す */}
			<div
				aria-label={fill(calendar.summary, {
					weeks: WEEKS,
					days: recent.length,
				})}
				className="flex h-38 flex-row-reverse flex-wrap justify-between gap-x-0.5 gap-y-4 overflow-hidden"
				role="img"
			>
				{Array.from({ length: WEEKS }, (_, back) => {
					const sunday = addDays(start, (WEEKS - 1 - back) * 7);
					return (
						<div className="flex h-38 flex-col gap-0.5" key={sunday}>
							{Array.from({ length: 7 }, (_, i) => {
								const day = addDays(sunday, i);
								if (day > today) return null;
								const seen = days?.[day]?.seen ?? 0;
								return (
									<span
										className={`size-5 rounded-sm ${LEVELS[levelOf(seen)]} ${day === today ? "outline-2 outline-line-strong -outline-offset-2" : ""}`}
										key={day}
										title={`${label(day)} ${fill(common.questions, { count: seen })}`}
									/>
								);
							})}
						</div>
					);
				})}
			</div>
		</div>
	);
}
