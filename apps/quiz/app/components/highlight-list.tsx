import {
	FlameIcon,
	LibraryIcon,
	type LucideIcon,
	RotateCcwIcon,
	TargetIcon,
	TrophyIcon,
} from "lucide-react";
import type { Highlight } from "~/lib/highlights";
import { useCopy } from "~/lib/locale";
import { Sparks } from "./sparks";

const ICONS: Record<Highlight["kind"], LucideIcon> = {
	streak: FlameIcon,
	goal: TargetIcon,
	covered: LibraryIcon,
	perfect: TrophyIcon,
	recovered: RotateCcwIcon,
};

/** 解き終えたときに、続けた成果を知らせる。節目だけ、一度光って火の粉が散る */
export function HighlightList({ items }: { items: Highlight[] }) {
	const { highlights } = useCopy();
	if (items.length === 0) return null;
	return (
		<ul aria-label={highlights.label} className="flex flex-col gap-2.5">
			{items.map((item) => {
				const Icon = ICONS[item.kind];
				return (
					<li
						className={`relative flex items-center gap-3 rounded-lg border bg-surface-raised px-4 py-3 ${item.special ? "motion-flare border-chart-1" : "border-line-subtle"}`}
						key={item.kind}
					>
						{item.special && <Sparks />}
						<Icon
							aria-hidden="true"
							className={`size-6 shrink-0 ${item.special ? "text-chart-1" : "text-fg-muted"}`}
						/>
						<div>
							<p className="font-semibold text-base text-fg-strong">
								{item.title}
							</p>
							{item.note && (
								<p className="text-fg-muted text-sm">{item.note}</p>
							)}
						</div>
					</li>
				);
			})}
		</ul>
	);
}
