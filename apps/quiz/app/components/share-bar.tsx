import type { ReactNode } from "react";

/** 割合を 1 本の横棒と数字で示す行。値はいつも文字でも出すので、色に頼らず読める */
export function ShareBar({
	label,
	value,
	valueText,
	note,
	max = 1,
}: {
	label: ReactNode;
	/** 0〜1。まだ値がなければ undefined */
	value: number | undefined;
	valueText: string;
	note?: ReactNode;
	/** 棒の右端にあたる値 */
	max?: number;
}) {
	return (
		<div className="flex flex-col gap-1.5">
			<div className="flex items-baseline justify-between gap-3 text-sm">
				<span className="min-w-0 text-fg">{label}</span>
				<span className="shrink-0 text-fg-strong tabular-nums">
					{valueText}
				</span>
			</div>
			<div
				aria-hidden="true"
				className="h-2 overflow-hidden rounded-sm bg-surface-sunken"
			>
				<div
					className="h-full rounded-sm bg-chart-1"
					style={{ width: `${Math.min((value ?? 0) / max, 1) * 100}%` }}
				/>
			</div>
			{note && <div className="text-fg-muted text-xs">{note}</div>}
		</div>
	);
}

export const percent = (value: number | undefined) =>
	value === undefined ? "—" : `${Math.round(value * 100)}%`;
