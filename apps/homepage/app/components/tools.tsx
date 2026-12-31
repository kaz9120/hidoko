import { ArrowUpRightIcon } from "lucide-react";

import { cn } from "takibi-design-system";
import { TOOLS } from "~/data/tools";
import { useCopy } from "~/lib/locale";

export function Tools() {
	const { projects } = useCopy();
	return (
		<div className="grid max-w-[720px] grid-cols-1 gap-4">
			{TOOLS.map((tool) => (
				<a
					key={tool.id}
					href={tool.href}
					target="_blank"
					rel="noreferrer"
					className={cn(
						"flex flex-col gap-3 rounded-lg border bg-surface-raised px-7 py-[26px] text-fg shadow-card transition-all duration-200",
						"hover:-translate-y-0.5 hover:border-line-strong",
						tool.accent &&
							"border-[color-mix(in_oklab,var(--color-brand)_22%,var(--color-line))]",
					)}
				>
					<div className="flex items-baseline justify-between gap-3.5">
						<h3 className="m-0 text-[22px] font-semibold tracking-[-0.018em] text-fg-strong">
							{projects[tool.id].name}
						</h3>
						<ArrowUpRightIcon
							className="size-3.5 shrink-0 text-brand"
							aria-hidden="true"
						/>
					</div>
					<p className="m-0 text-sm leading-[1.75] text-fg-muted">
						{projects[tool.id].description}
					</p>
				</a>
			))}
		</div>
	);
}
