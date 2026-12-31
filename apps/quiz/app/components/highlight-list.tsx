import type { Highlight } from "~/lib/highlights";
import { useCopy } from "~/lib/locale";
import { Sparks } from "./sparks";

/** 解き終えたときに、続けた成果を知らせる。節目だけ、一度光って火の粉が散る */
export function HighlightList({ items }: { items: Highlight[] }) {
	const { highlights } = useCopy();
	if (items.length === 0) return null;
	return (
		<ul
			aria-label={highlights.label}
			className="flex flex-col items-center gap-1.5"
		>
			{items.map((item) => (
				<li
					className={`relative font-semibold text-base ${
						item.special
							? "motion-flare rounded-md border border-chart-1 bg-surface-raised px-4 py-1.5 text-fg-strong"
							: item.kind === "streak"
								? "text-brand"
								: "text-fg-muted"
					}`}
					key={item.kind}
				>
					{item.special && <Sparks />}
					{item.title}
				</li>
			))}
		</ul>
	);
}
