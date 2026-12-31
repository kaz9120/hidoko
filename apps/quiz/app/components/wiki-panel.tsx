import { ChevronDownIcon } from "lucide-react";
import { useState } from "react";
import { Button, Link, Skeleton } from "takibi-design-system";
import { useCopy, useLocale } from "~/lib/locale";
import { preloadSummary, useWikiSummary, wikiUrl } from "~/lib/wikipedia";

/** 記事名から「 (曖昧さ回避の補足)」を外す。外すと同じ名前が並ぶときは、そのまま出す */
function shortTitles(titles: string[]) {
	const short = titles.map((t) => t.replace(/ \(.+\)$/, ""));
	return short.map((s, i) =>
		short.indexOf(s) === short.lastIndexOf(s) ? s : titles[i],
	);
}

/** 出典の記事と周辺の記事の名前。押すと、その場で Wikipedia の要約を開く */
export function WikiPanel({
	article,
	related,
}: {
	article: string;
	related: string[];
}) {
	const { wiki } = useCopy();
	const [current, setCurrent] = useState<string>();
	const titles = [article, ...related.filter((t) => t !== article)];
	const labels = shortTitles(titles);

	return (
		<section aria-label={wiki.title} className="flex flex-col gap-3">
			<div className="flex flex-wrap gap-x-5" lang="ja">
				{titles.map((title, i) => (
					<button
						aria-expanded={title === current}
						className="flex min-h-11 items-center gap-1 text-base text-fg-strong underline decoration-line-strong underline-offset-8 hover:decoration-brand focus-visible:outline-2 focus-visible:outline-focus aria-expanded:text-brand aria-expanded:decoration-brand"
						key={title}
						onClick={() => setCurrent(title === current ? undefined : title)}
						onPointerEnter={() => preloadSummary(title)}
						type="button"
					>
						{labels[i]}
						<ChevronDownIcon
							aria-hidden="true"
							className={`size-4 text-fg-muted ${title === current ? "rotate-180" : ""}`}
						/>
					</button>
				))}
			</div>
			{current && <WikiArticle key={current} title={current} />}
		</section>
	);
}

function WikiArticle({ title }: { title: string }) {
	const { wiki } = useCopy();
	const locale = useLocale();
	const { state, retry } = useWikiSummary(title);

	if (state.status === "loading") {
		return (
			<div aria-label={wiki.loading} className="space-y-2" role="status">
				<Skeleton className="h-4 w-full" />
				<Skeleton className="h-4 w-full" />
				<Skeleton className="h-4 w-2/3" />
			</div>
		);
	}

	if (state.status === "error") {
		return (
			<div className="flex flex-wrap items-center gap-3 text-fg-muted text-sm">
				<span>{wiki.failed}</span>
				<Button onClick={retry} size="sm" variant="secondary">
					{wiki.retry}
				</Button>
				<Link external href={wikiUrl(title)}>
					{wiki.open}
				</Link>
			</div>
		);
	}

	const { summary } = state;
	return (
		<article className="flex flex-col gap-3">
			<div className="flow-root" lang="ja">
				{summary.thumbnail && (
					<img
						alt=""
						className="float-right mb-2 ml-3 max-h-32 w-24 rounded-md object-contain"
						height={summary.thumbnail.height}
						loading="lazy"
						src={summary.thumbnail.source}
						width={summary.thumbnail.width}
					/>
				)}
				<p className="text-fg-muted text-sm">{summary.extract}</p>
			</div>
			<p className="text-fg-muted text-xs">
				<Link external href={summary.url}>
					{wiki.more}
				</Link>
				{" · "}
				<Link
					external
					href={`https://creativecommons.org/licenses/by-sa/4.0/deed.${locale}`}
					variant="muted"
				>
					CC BY-SA 4.0
				</Link>
			</p>
		</article>
	);
}
