// 記事の一覧。下書きが先、日付のあるものは新しい順。

import { useInstantPress } from "app-kit";
import { Plus } from "lucide-react";
import { Link, useNavigate } from "react-router";
import { dateOf, useCreate, useWorks } from "~/components/works";
import { preload, WORKS, type WorkItem } from "~/lib/api";
import { useCopy } from "~/lib/locale";
import { pageMeta } from "~/lib/page-meta";

export const meta = () => pageMeta((copy) => copy.works.articles);

const ROW =
	"flex w-full items-center gap-3 rounded-md px-2 py-3 text-left text-fg-strong outline-none transition-colors hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-focus";

export default function Articles() {
	const { works: text } = useCopy();
	const { works, instead } = useWorks("article");
	const create = useCreate("article");
	if (instead) return instead;
	return (
		<>
			<h1 className="sr-only">{text.articles}</h1>
			<ul className="flex flex-col divide-y divide-line-subtle">
				<li>
					<button
						className={`${ROW} text-fg-muted hover:text-fg-strong`}
						onClick={create}
						type="button"
					>
						<Plus aria-hidden className="size-4" />
						{text.create}
					</button>
				</li>
				{works.map((work) => (
					<Row key={work.id} work={work} />
				))}
			</ul>
		</>
	);
}

function Row({ work }: { work: WorkItem }) {
	const { works: text } = useCopy();
	const navigate = useNavigate();
	const to = `/works/${work.id}`;
	const press = useInstantPress(() => navigate(to));
	return (
		<li>
			<Link
				className={ROW}
				onPointerEnter={() => preload(`${WORKS}/${work.id}`)}
				prefetch="viewport"
				to={to}
				{...press}
			>
				<span className="min-w-0 flex-1 truncate">{work.title}</span>
				<span className="shrink-0 text-fg-muted text-sm tabular-nums">
					{dateOf(work) ?? text.draft}
				</span>
			</Link>
		</li>
	);
}
