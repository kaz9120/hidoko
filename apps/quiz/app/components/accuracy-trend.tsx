import { fill } from "app-kit/copy";
import { useCopy, useLocale } from "~/lib/locale";
import type { Week } from "~/lib/stats";
import { percent } from "./share-bar";

/** 目盛りの間隔 */
const STEP = 0.2;

/** 週ごとの正答率の折れ線。最新の値だけを数字で出し、ほかの週は重ねると出る */
export function AccuracyTrend({ weeks }: { weeks: Week[] }) {
	const { stats } = useCopy();
	const format = new Intl.DateTimeFormat(useLocale(), {
		month: "short",
		day: "numeric",
		timeZone: "UTC",
	});
	const rates = weeks.map((w) => w.rate);
	// 目盛りは 3 本以上にして、小さな揺れを大きく見せない
	const top = Math.min(5, Math.floor(Math.max(...rates) / STEP) + 1);
	const bottom = Math.max(
		0,
		Math.min(top - 2, Math.floor(Math.min(...rates) / STEP)),
	);
	const y = (rate: number) => (100 * (top - rate / STEP)) / (top - bottom);
	const scale = Array.from(
		{ length: top - bottom + 1 },
		(_, i) => (top - i) * STEP,
	);
	const last = weeks[weeks.length - 1];
	// 数字は、線の上がり下がりに重ならない高さに置く
	const above = Math.min(...weeks.slice(-3).map((w) => y(w.rate)));
	const label = (week: Week) =>
		fill(stats.trendWeek, {
			date: format.format(new Date(week.start)),
			rate: percent(week.rate),
		});
	return (
		<div
			aria-label={weeks.map(label).join("\n")}
			className="relative my-2 h-28"
			role="img"
		>
			{scale.map((rate) => (
				<div
					className="absolute inset-x-0 flex h-0 items-center gap-2"
					key={rate}
					style={{ top: `${y(rate)}%` }}
				>
					<span className="flex-1 border-line-subtle border-t" />
					<span className="w-10 text-right text-fg-muted text-xs tabular-nums">
						{percent(rate)}
					</span>
				</div>
			))}
			<div className="absolute inset-y-0 right-14 left-0">
				<svg
					aria-hidden="true"
					className="absolute inset-0 size-full overflow-visible"
					preserveAspectRatio="none"
					viewBox="0 0 100 100"
				>
					<polyline
						className="fill-none stroke-2 stroke-chart-1"
						points={weeks
							.map((w) => `${w.position * 100},${y(w.rate)}`)
							.join(" ")}
						strokeLinejoin="round"
						vectorEffect="non-scaling-stroke"
					/>
				</svg>
				{weeks.map((week) => (
					<span
						className="-translate-x-1/2 group absolute inset-y-0 w-1/12"
						key={week.start}
						style={{ left: `${week.position * 100}%` }}
						title={label(week)}
					>
						<span
							className={`-translate-x-1/2 -translate-y-1/2 absolute left-1/2 size-2.5 rounded-full bg-chart-1 outline-2 outline-surface ${week === last ? "" : "opacity-0 group-hover:opacity-100"}`}
							style={{ top: `${y(week.rate)}%` }}
						/>
						{week === last && (
							<span
								className="-translate-y-7 absolute right-1/2 font-semibold text-fg-strong text-sm tabular-nums"
								style={{ top: `${above}%` }}
							>
								{percent(week.rate)}
							</span>
						)}
					</span>
				))}
			</div>
		</div>
	);
}
