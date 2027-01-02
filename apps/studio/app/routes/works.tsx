// スライドの一覧。下書きが先、日付のあるものは新しい順。

import { useInstantPress } from "app-kit";
import { Plug, Plus } from "lucide-react";
import { Link, useNavigate } from "react-router";
import { InteractiveCard, InteractiveCardTitle } from "takibi-design-system";
import { DeckThumb } from "~/components/deck-thumb";
import { dateOf, useCreate, useWorks } from "~/components/works";
import { preload, WORKS, type WorkItem } from "~/lib/api";
import { useCopy } from "~/lib/locale";

const TILE =
	"flex size-full min-h-24 items-center justify-center gap-2 rounded-lg border border-line-strong border-dashed text-fg-muted outline-none transition-colors hover:bg-surface-hover hover:text-fg-strong focus-visible:outline-2 focus-visible:outline-focus focus-visible:outline-offset-2";

export default function Slides() {
	const { works: text, menu } = useCopy();
	const { works, instead, isNew } = useWorks("talk");
	const create = useCreate("talk");
	if (instead) return instead;
	return (
		<>
			<h1 className="sr-only">{text.talks}</h1>
			<ul className="grid grid-cols-[minmax(0,1fr)] gap-5 sm:grid-cols-2 lg:grid-cols-3">
				<li>
					<button className={TILE} onClick={create} type="button">
						<Plus aria-hidden className="size-4" />
						{text.createTalk}
					</button>
				</li>
				{isNew && (
					<li>
						<Link className={TILE} prefetch="viewport" to="/connect">
							<Plug aria-hidden className="size-4" />
							{menu.connect}
						</Link>
					</li>
				)}
				{works.map((work) => (
					<Card key={work.id} work={work} />
				))}
			</ul>
		</>
	);
}

function Card({ work }: { work: WorkItem }) {
	const { works: text } = useCopy();
	const navigate = useNavigate();
	const to = `/works/${work.id}`;
	const press = useInstantPress(() => navigate(to));
	return (
		<li>
			<InteractiveCard
				className="gap-0 overflow-hidden p-0"
				onPointerEnter={() => preload(`${WORKS}/${work.id}`)}
				render={<Link prefetch="viewport" to={to} {...press} />}
			>
				{work.coverUrl && <DeckThumb title={work.title} url={work.coverUrl} />}
				<InteractiveCardTitle className="flex items-baseline gap-3 px-4 py-3 text-base">
					<span className="min-w-0 flex-1 truncate">{work.title}</span>
					<span className="shrink-0 font-normal text-fg-muted text-sm tabular-nums">
						{dateOf(work) ?? text.draft}
					</span>
				</InteractiveCardTitle>
			</InteractiveCard>
		</li>
	);
}
