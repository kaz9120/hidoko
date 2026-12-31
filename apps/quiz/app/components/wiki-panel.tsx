import { Fill } from "app-kit/copy";
import { useState } from "react";
import { Button, Link, Skeleton } from "takibi-design-system";
import { useCopy, useLocale } from "~/lib/locale";
import { useWikiSummary, wikiUrl } from "~/lib/wikipedia";

/** 記事名から「 (曖昧さ回避の補足)」を外す。外すと同じ名前が並ぶときは、そのまま出す */
function shortTitles(titles: string[]) {
	const short = titles.map((t) => t.replace(/ \(.+\)$/, ""));
	return short.map((s, i) =>
		short.indexOf(s) === short.lastIndexOf(s) ? s : titles[i],
	);
}

/** 出典の記事と周辺の記事を切り替えながら、Wikipedia の要約を読む面 */
export function WikiPanel({
	article,
	related,
}: {
	article: string;
	related: string[];
}) {
	const { wiki } = useCopy();
	const [current, setCurrent] = useState(article);
	const titles = [article, ...related.filter((t) => t !== article)];
	const labels = shortTitles(titles);

	return (
		<section
			aria-label={wiki.title}
			className="flex flex-col gap-3 rounded-lg border border-line-subtle bg-surface-sunken p-4"
		>
			<h3 className="font-semibold text-fg-strong text-sm">{wiki.title}</h3>
			<div className="flex flex-wrap gap-2" lang="ja">
				{titles.map((title, i) => (
					<button
						aria-pressed={title === current}
						className="min-h-9 rounded-full border border-line px-3 text-fg-muted text-sm transition-colors duration-(--duration-fast) ease-standard hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-focus aria-pressed:border-brand aria-pressed:bg-brand-soft aria-pressed:text-brand"
						key={title}
						onClick={() => setCurrent(title)}
						type="button"
					>
						{labels[i]}
					</button>
				))}
			</div>
			<WikiArticle key={current} title={current} />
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
				<h4 className="mb-1 font-semibold text-fg text-sm">{summary.title}</h4>
				<p className="text-fg-muted text-sm">{summary.extract}</p>
			</div>
			<p className="text-fg-muted text-xs">
				<Link external href={summary.url}>
					{wiki.more}
				</Link>
				<span className="ml-2">
					<Fill
						text={wiki.credit}
						values={{
							title: <span lang="ja">{summary.title}</span>,
							license: (
								<Link
									external
									href={`https://creativecommons.org/licenses/by-sa/4.0/deed.${locale}`}
									variant="muted"
								>
									CC BY-SA 4.0
								</Link>
							),
						}}
					/>
				</span>
			</p>
		</article>
	);
}
