import { localeMeta, localeOf } from "app-kit/locale";
import type { MetaFunction } from "react-router";

import { About } from "~/components/about";
import { Contact } from "~/components/contact";
import { MoreLink } from "~/components/external";
import { Footer } from "~/components/footer";
import { Hero } from "~/components/hero";
import { MediaList } from "~/components/media-list";
import { Projects } from "~/components/projects";
import { Section } from "~/components/section";
import { Talks } from "~/components/talks";
import { TopNav } from "~/components/top-nav";
import { Writing } from "~/components/writing";
import { getCopy } from "~/copy";
import { TALK_LINKS } from "~/data/talks";
import { WRITING_LINKS } from "~/data/writing";
import { useCopy } from "~/lib/locale";

const SITE_URL = "https://y-kaz.com/";

export const meta: MetaFunction = ({ location }) => {
	const locale = localeOf(location.pathname);
	const { title, description } = getCopy(locale).site;
	return [
		{ title },
		{ name: "description", content: description },
		{ property: "og:title", content: title },
		{ property: "og:description", content: description },
		{ property: "og:type", content: "website" },
		{ property: "og:image", content: `${SITE_URL}og-${locale}.jpg` },
		{ property: "og:image:width", content: "1200" },
		{ property: "og:image:height", content: "630" },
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
				<About />
			</Section>

			<Section id="projects" title={sections.projects}>
				<Projects />
			</Section>

			<Section
				id="talks"
				title={sections.talks}
				more={TALK_LINKS.map((link) => <MoreLink key={link.href} {...link} />)}
			>
				<Talks />
			</Section>

			<Section
				id="writing"
				title={sections.writing}
				more={WRITING_LINKS.map((link) => (
					<MoreLink key={link.href} {...link} />
				))}
			>
				<Writing />
			</Section>

			<Section id="media" title={sections.media}>
				<MediaList />
			</Section>

			<Contact />
			<Footer />
		</div>
	);
}
