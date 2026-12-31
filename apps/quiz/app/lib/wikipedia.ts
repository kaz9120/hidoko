import { useEffect, useState } from "react";
import { prefersLessData, preloadImage, preloadText } from "./preload";

export interface WikiSummary {
	title: string;
	extract: string;
	url: string;
	thumbnail?: { source: string; width: number; height: number };
}

export const wikiUrl = (title: string) =>
	`https://ja.wikipedia.org/wiki/${encodeURIComponent(title.replaceAll(" ", "_"))}`;

const cache = new Map<string, WikiSummary>();

export async function fetchSummary(
	title: string,
	signal?: AbortSignal,
): Promise<WikiSummary> {
	const cached = cache.get(title);
	if (cached) return cached;
	const res = await fetch(
		`https://ja.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title.replaceAll(" ", "_"))}`,
		{ signal },
	);
	if (!res.ok) throw new Error(`Wikipedia: ${res.status}`);
	const body = (await res.json()) as {
		title: string;
		extract?: string;
		thumbnail?: WikiSummary["thumbnail"];
	};
	const summary: WikiSummary = {
		title: body.title,
		extract: body.extract ?? "",
		url: wikiUrl(body.title),
		thumbnail: body.thumbnail,
	};
	cache.set(title, summary);
	return summary;
}

const fetching = new Map<string, Promise<unknown>>();

/** 開く前に、要約と画像を読んでおく。失敗したら、開いたときに読み直す */
export function preloadSummary(title: string) {
	if (cache.has(title) || fetching.has(title) || prefersLessData()) return;
	fetching.set(
		title,
		fetchSummary(title)
			.then(({ extract, thumbnail }) => {
				preloadText(extract);
				if (thumbnail) preloadImage(thumbnail.source);
			})
			.catch(() => {})
			.finally(() => fetching.delete(title)),
	);
}

export type SummaryState =
	| { status: "loading" }
	| { status: "error" }
	| { status: "ready"; summary: WikiSummary };

export function useWikiSummary(title: string) {
	const [state, setState] = useState<{ title: string } & SummaryState>({
		title,
		status: "loading",
	});
	const [attempt, setAttempt] = useState(0);

	// biome-ignore lint/correctness/useExhaustiveDependencies: attempt は読み直しの合図
	useEffect(() => {
		if (cache.has(title)) return;
		const controller = new AbortController();
		setState({ title, status: "loading" });
		// 先に読みに行っていれば、同じものを 2 度読まずに待つ
		Promise.resolve(fetching.get(title))
			.then(() => fetchSummary(title, controller.signal))
			.then((summary) => setState({ title, status: "ready", summary }))
			.catch(() => {
				if (!controller.signal.aborted) setState({ title, status: "error" });
			});
		return () => controller.abort();
	}, [title, attempt]);

	const cached = cache.get(title);
	const current: SummaryState = cached
		? { status: "ready", summary: cached }
		: state.title === title
			? state
			: { status: "loading" };
	return { state: current, retry: () => setAttempt((n) => n + 1) };
}
