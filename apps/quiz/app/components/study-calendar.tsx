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
	{ label: "なし", className: "bg-surface-sunken" },
	{ label: "目標の半分まで", className: "bg-chart-1/35" },
	{ label: "目標まで", className: "bg-chart-1/65" },
	{ label: "目標達成", className: "bg-chart-1" },
];

const levelOf = (seen: number, daily: number) =>
	seen === 0 ? 0 : seen < daily / 2 ? 1 : seen < daily ? 2 : 3;

const label = (day: string) => {
	const [, month, date] = day.split("-").map(Number);
	return `${month}月${date}日`;
};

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
	const start = addDays(today, -new Date(today).getUTCDay() - (WEEKS - 1) * 7);
	const recent = activeDays(days).filter((day) => day >= start);
	return (
		<div className="flex flex-col gap-4">
			<dl className="grid grid-cols-3 gap-3">
				{[
					["いまの連続", currentStreak(days, today)],
					["最長の連続", longestStreak(days)],
					["解いた日", activeDays(days).length],
				].map(([name, value]) => (
					<div className="flex flex-col gap-1" key={name}>
						<dt className="text-fg-muted text-xs">{name}</dt>
						<dd className="font-semibold text-fg-strong text-xl">
							{value}
							<span className="font-normal text-fg-muted text-sm"> 日</span>
						</dd>
					</div>
				))}
			</dl>
			<div
				aria-label={`この${WEEKS}週間では${recent.length}日解きました`}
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
							title={`${label(day)} ${seen}問`}
						/>
					);
				})}
			</div>
			<div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-fg-muted text-xs">
				<span>{label(start)}から今日まで</span>
				<ul className="flex flex-wrap gap-x-3 gap-y-1">
					{LEVELS.map((level) => (
						<li className="flex items-center gap-1" key={level.label}>
							<span
								aria-hidden="true"
								className={`size-3 rounded-sm ${level.className}`}
							/>
							{level.label}
						</li>
					))}
				</ul>
			</div>
		</div>
	);
}
