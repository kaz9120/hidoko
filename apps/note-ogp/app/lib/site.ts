import { localeMeta, localeOf } from "app-kit/locale";
import { type Copy, getCopy } from "~/copy";

const SITE_URL = "https://note-ogp.y-kaz.com/";

/** ページの meta。pick で、文言の中のページの名前を選ぶ。省くとサイト全体のものになる */
export const pageMeta =
	(pick?: (copy: Copy) => string) =>
	({ location }: { location: { pathname: string } }) => {
		const locale = localeOf(location.pathname);
		const copy = getCopy(locale);
		const { name, description } = copy.site;
		const title = pick ? `${pick(copy)} | ${name}` : name;
		return [
			{ title },
			{ name: "description", content: description },
			{ property: "og:title", content: title },
			{ property: "og:description", content: description },
			{ property: "og:type", content: "website" },
			{
				property: "og:image",
				content: new URL(`/og/${locale}.png`, SITE_URL).href,
			},
			{ property: "og:image:width", content: "1200" },
			{ property: "og:image:height", content: "630" },
			{ name: "twitter:card", content: "summary_large_image" },
			{ name: "twitter:site", content: "@kyamamoto9120" },
			...localeMeta(SITE_URL, location.pathname),
		];
	};
