import { useEffect, useState } from "react";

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
		const controller = new AbortController();
		setState({ title, status: "loading" });
		fetchSummary(title, controller.signal)
			.then((summary) => setState({ title, status: "ready", summary }))
			.catch(() => {
				if (!controller.signal.aborted) setState({ title, status: "error" });
			});
		return () => controller.abort();
	}, [title, attempt]);

	const current: SummaryState =
		state.title === title ? state : { status: "loading" };
	return { state: current, retry: () => setAttempt((n) => n + 1) };
}
