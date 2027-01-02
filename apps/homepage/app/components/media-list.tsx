import { ArrowUpRightIcon, MicIcon, NewspaperIcon } from "lucide-react";
import { DateText, External } from "~/components/external";
import { MEDIA, type MediaItem } from "~/data/media";

const ICONS = { interview: NewspaperIcon, podcast: MicIcon };

export function MediaList() {
	return (
		<div className="flex flex-col">
			{MEDIA.map((item) => (
				<MediaRow key={item.href} item={item} />
			))}
		</div>
	);
}

function MediaRow({ item }: { item: MediaItem }) {
	const Icon = ICONS[item.type];
	return (
		<External
			href={item.href}
			className="group flex items-start gap-4 border-b border-line-subtle py-5 text-fg first:pt-0 last:border-b-0 last:pb-0"
		>
			<Icon className="mt-0.5 size-5 shrink-0 text-brand" aria-hidden="true" />
			<div className="min-w-0 flex-1" lang="ja">
				<div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-fg-muted">
					<DateText date={item.date} />
					<span>{item.outlet}</span>
				</div>
				<h3 className="mt-1.5 mb-0 text-base font-semibold leading-[1.6] text-fg-strong transition-colors [word-break:auto-phrase] group-hover:text-brand">
					{item.title}
				</h3>
			</div>
			<ArrowUpRightIcon
				className="mt-1 size-4 shrink-0 text-fg-subtle"
				aria-hidden="true"
			/>
		</External>
	);
}
