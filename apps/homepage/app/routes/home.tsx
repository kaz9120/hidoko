import { localeMeta, localeOf } from "app-kit/locale";
import { ArrowUpRightIcon } from "lucide-react";
import type { MetaFunction } from "react-router";

import { Bio } from "~/components/bio";
import { Decks } from "~/components/decks";
import { Footer } from "~/components/footer";
import { Hero } from "~/components/hero";
import { MediaList } from "~/components/media-list";
import { NotePicks } from "~/components/note-picks";
import { Section } from "~/components/section";
import { Tools } from "~/components/tools";
import { TopNav } from "~/components/top-nav";
import { getCopy } from "~/copy";
import { DECKS_INDEX_LINK } from "~/data/decks";
import { MEDIA } from "~/data/media";
import { NOTE_INDEX_LINKS } from "~/data/notes";
import { useCopy } from "~/lib/locale";

const SITE_URL = "https://y-kaz.com/";

export const meta: MetaFunction = ({ location }) => {
	const { title, description } = getCopy(localeOf(location.pathname)).site;
	return [
		{ title },
		{ name: "description", content: description },
		{ property: "og:title", content: title },
		{ property: "og:description", content: description },
		{ property: "og:type", content: "website" },
		{ name: "twitter:card", content: "summary_large_image" },
		{ name: "twitter:site", content: "@kyamamoto9120" },
		...localeMeta(SITE_URL, location.pathname),
	];
};

export default function Home() {
	const { sections } = useCopy();
	return (
		<div id="top">
			<TopNav />
			<Hero />

			<Section id="about" title={sections.about}>
				<Bio />
			</Section>

			<Section
				id="picks"
				title={sections.writing}
				more={NOTE_INDEX_LINKS.map((link) => (
					<MoreLink key={link.href} {...link} />
				))}
			>
				<NotePicks />
			</Section>

			<Section
				id="decks"
				title={sections.talks}
				more={<MoreLink {...DECKS_INDEX_LINK} />}
			>
				<Decks />
			</Section>

			{MEDIA.length > 0 && (
				<Section id="media" title={sections.media}>
					<MediaList />
				</Section>
			)}

			<Section id="tools" title={sections.projects}>
				<Tools />
			</Section>

			<Footer />
		</div>
	);
}

function MoreLink({ href, label }: { href: string; label: string }) {
	return (
		<a
			href={href}
			target="_blank"
			rel="noreferrer"
			className="inline-flex items-center gap-1 border-b border-transparent pb-px font-medium text-brand transition-all duration-200 hover:border-brand-hover hover:text-brand-hover"
		>
			{label}
			<ArrowUpRightIcon className="size-3.5" aria-hidden="true" />
		</a>
	);
}
