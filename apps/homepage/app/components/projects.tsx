import { ArrowUpRightIcon } from "lucide-react";
import { cn } from "takibi-design-system";
import { External } from "~/components/external";
import { Picture, ROW, ROW_PICTURE } from "~/components/picture";
import { PROJECTS } from "~/data/projects";
import { useCopy } from "~/lib/locale";

export function Projects() {
	const { projects } = useCopy();
	return (
		<div className="grid grid-cols-1 gap-x-7 gap-y-8 min-[640px]:grid-cols-2 min-[640px]:gap-y-10 min-[960px]:grid-cols-3">
			{PROJECTS.map(({ id, href, image }, i) => (
				<External
					className={cn(
						i === 0
							? "group flex flex-col gap-4 text-fg min-[640px]:col-span-full min-[640px]:grid min-[640px]:grid-cols-[1.25fr_1fr] min-[640px]:items-center min-[640px]:gap-10"
							: ROW,
					)}
					href={href}
					key={id}
				>
					<Picture
						className={cn("aspect-[16/10]", i > 0 && ROW_PICTURE)}
						src={image}
					/>
					<div>
						<h3
							className={cn(
								"m-0 flex items-center gap-1.5 font-semibold text-fg-strong transition-colors group-hover:text-brand",
								i === 0 ? "text-2xl" : "text-lg",
							)}
						>
							{projects[id].name}
							<ArrowUpRightIcon
								className="size-4 shrink-0 text-brand"
								aria-hidden="true"
							/>
						</h3>
						<p
							className={cn(
								"mt-1 mb-0 text-fg-muted",
								i === 0 ? "text-base leading-[1.9]" : "text-sm leading-[1.75]",
							)}
						>
							{projects[id].description}
						</p>
					</div>
				</External>
			))}
		</div>
	);
}
