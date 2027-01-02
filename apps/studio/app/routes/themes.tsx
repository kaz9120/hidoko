// テーマの一覧。見本を並べて見比べる。

import { Link } from "react-router";
import {
	Badge,
	InteractiveCard,
	InteractiveCardTitle,
} from "takibi-design-system";
import { Message } from "~/components/message";
import { ThemeSheet } from "~/components/theme-sheet";
import {
	errorText,
	preload,
	THEMES,
	type ThemeItem,
	useResource,
} from "~/lib/api";
import { useCopy } from "~/lib/locale";
import { pageMeta } from "~/lib/page-meta";

export const meta = () => pageMeta((copy) => copy.themes.page);

export default function Themes() {
	const copy = useCopy();
	const { data, error, reload } = useResource<{ themes: ThemeItem[] }>(THEMES);
	if (!data) {
		return error ? (
			<Message retry={reload} title={errorText(copy, error)} />
		) : null;
	}
	return (
		<div className="flex flex-col gap-5">
			<h1 className="font-semibold text-2xl text-fg-strong">
				{copy.themes.page}
			</h1>
			<ul className="grid gap-5 sm:grid-cols-2">
				{data.themes.map((theme) => (
					<li key={theme.id}>
						<InteractiveCard
							className="gap-0 overflow-hidden p-0"
							onPointerEnter={() => preload(`/api/works/${theme.id}`)}
							render={<Link prefetch="viewport" to={`/works/${theme.id}`} />}
						>
							<ThemeSheet title={theme.title} url={theme.sheetUrl} />
							<InteractiveCardTitle className="px-4 py-3">
								<span className="min-w-0 truncate">{theme.title}</span>
								{theme.outdated && (
									<Badge className="ml-auto shrink-0">
										{copy.themes.outdated}
									</Badge>
								)}
							</InteractiveCardTitle>
						</InteractiveCard>
					</li>
				))}
			</ul>
		</div>
	);
}
