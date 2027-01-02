import { cn } from "takibi-design-system";
import { DateText, External } from "~/components/external";
import { Picture, ROW, ROW_PICTURE } from "~/components/picture";
import { ARTICLES } from "~/data/writing";

export function Writing() {
	return (
		<div className="grid grid-cols-1 gap-x-7 gap-y-6 min-[640px]:grid-cols-2 min-[640px]:gap-y-10 min-[960px]:grid-cols-3">
			{ARTICLES.map((article) => (
				<External className={ROW} href={article.href} key={article.href}>
					<Picture
						className={cn("aspect-[1.91]", ROW_PICTURE)}
						src={article.image}
					/>
					<div className="min-w-0 [overflow-wrap:anywhere]">
						<DateText date={article.date} />
						<h3
							className="mt-1 mb-0 text-sm font-semibold leading-[1.6] text-fg-strong transition-colors [word-break:auto-phrase] group-hover:text-brand min-[640px]:text-base min-[640px]:leading-[1.6]"
							lang="ja"
						>
							{article.title}
						</h3>
					</div>
				</External>
			))}
		</div>
	);
}
