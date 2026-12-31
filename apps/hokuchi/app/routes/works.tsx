// 作品の一覧。下書きが先、日付のあるものは新しい順。

import { FileText, Plus, Presentation } from "lucide-react";
import { useDeferredValue, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router";
import {
	Button,
	buttonVariants,
	EmptyState,
	EmptyStateActions,
	EmptyStateTitle,
	Input,
	ToggleGroup,
	ToggleGroupItem,
	toast,
} from "takibi-design-system";
import { Message } from "~/components/message";
import {
	call,
	errorText,
	preload,
	useResource,
	type WorkItem,
} from "~/lib/api";
import { useCopy } from "~/lib/locale";
import { WORKS } from "./shell";

type Kind = "all" | WorkItem["kind"];

/** 打ち終わるのを待ってから探す */
function useSearch() {
	const [query, setQuery] = useState("");
	const [settled, setSettled] = useState("");
	useEffect(() => {
		const timer = setTimeout(() => setSettled(query.trim()), 200);
		return () => clearTimeout(timer);
	}, [query]);
	return { query, setQuery, settled };
}

export default function Works() {
	const copy = useCopy();
	const { works: text } = copy;
	const navigate = useNavigate();
	const [kind, setKind] = useState<Kind>("all");
	const { query, setQuery, settled } = useSearch();
	const { data, error, reload } = useResource<{ works: WorkItem[] }>(
		settled ? `${WORKS}?q=${encodeURIComponent(settled)}` : WORKS,
	);
	// 探し直している間は、前の結果を見せておく
	const latest = useLatest(data?.works);
	const works = useDeferredValue(latest)?.filter(
		(work) => kind === "all" || work.kind === kind,
	);
	const isEmpty = !settled && latest?.length === 0;

	async function create() {
		try {
			const { id } = await call<{ id: string }>("POST", WORKS, {
				kind: "article",
				title: text.untitled,
			});
			navigate(`/works/${id}`);
		} catch (err) {
			toast.add({ title: errorText(copy, err), type: "danger" });
		}
	}

	if (error && !latest) {
		return <Message title={errorText(copy, error)} retry={reload} />;
	}
	if (isEmpty) {
		return (
			<EmptyState>
				<EmptyStateTitle>{text.empty}</EmptyStateTitle>
				<EmptyStateActions>
					<Link className={buttonVariants()} prefetch="viewport" to="/connect">
						{text.connect}
					</Link>
					<Button onClick={create} variant="secondary">
						{text.create}
					</Button>
				</EmptyStateActions>
			</EmptyState>
		);
	}
	return (
		<div className="flex flex-col gap-4">
			<h1 className="sr-only">{text.page}</h1>
			<div className="flex flex-wrap items-center gap-3">
				<Input
					aria-label={text.search}
					className="min-w-40 flex-1"
					onChange={(e) => setQuery(e.target.value)}
					placeholder={text.search}
					type="search"
					value={query}
				/>
				<ToggleGroup
					aria-label={text.kind}
					onValueChange={(value) => value[0] && setKind(value[0] as Kind)}
					value={[kind]}
					variant="segmented"
				>
					<ToggleGroupItem value="all">{text.all}</ToggleGroupItem>
					<ToggleGroupItem value="article">{text.articles}</ToggleGroupItem>
					<ToggleGroupItem value="talk">{text.talks}</ToggleGroupItem>
				</ToggleGroup>
				<Button onClick={create} variant="secondary">
					<Plus aria-hidden />
					{text.create}
				</Button>
			</div>
			<ul className="flex flex-col divide-y divide-line-subtle">
				{works?.map((work) => (
					<Row key={work.id} work={work} />
				))}
			</ul>
			{works?.length === 0 && (
				<p className="text-fg-muted text-sm">{text.noMatch}</p>
			)}
		</div>
	);
}

function useLatest<T>(value: T | undefined): T | undefined {
	const [latest, setLatest] = useState(value);
	if (value !== undefined && value !== latest) setLatest(value);
	return value ?? latest;
}

function Row({ work }: { work: WorkItem }) {
	const { works: text } = useCopy();
	const Icon = work.kind === "talk" ? Presentation : FileText;
	return (
		<li>
			<Link
				className="flex items-center gap-3 rounded-md px-2 py-3 text-fg-strong transition-colors hover:bg-surface-hover"
				onPointerEnter={() => preload(`${WORKS}/${work.id}`)}
				prefetch="viewport"
				to={`/works/${work.id}`}
			>
				<Icon
					aria-label={work.kind === "talk" ? text.talks : text.articles}
					className="size-4 shrink-0 text-fg-subtle"
				/>
				<span className="min-w-0 flex-1 truncate">{work.title}</span>
				<span className="shrink-0 text-fg-muted text-sm tabular-nums">
					{work.date?.replaceAll("-", "/") ?? text.draft}
				</span>
			</Link>
		</li>
	);
}
