import { localeMeta, localeOf } from "app-kit/locale";
import { type Copy, getCopy } from "~/copy";

export const SITE_URL = "https://snapcrop.y-kaz.com/";

/** ページの meta。pick で、文言の中のページの名前を選ぶ。省くとサイト全体のものになる */
export const pageMeta =
	(pick?: (copy: Copy) => string) =>
	({ location }: { location: { pathname: string } }) => {
		const locale = localeOf(location.pathname);
		const copy = getCopy(locale);
		const { site } = copy;
		const page = pick?.(copy);
		const title = page ? `${page} | snapcrop` : `snapcrop — ${site.tagline}`;
		return [
			{ title },
			{ name: "description", content: site.description },
			{ property: "og:title", content: title },
			{ property: "og:description", content: site.description },
			{ property: "og:type", content: "website" },
			{ property: "og:site_name", content: "snapcrop" },
			{
				property: "og:image",
				content: new URL(`/og/${locale}.png`, SITE_URL).href,
			},
			{ property: "og:image:width", content: "1200" },
			{ property: "og:image:height", content: "630" },
			{ name: "twitter:card", content: "summary_large_image" },
			{ name: "twitter:site", content: "@kyamamoto9120" },
			{ name: "twitter:creator", content: "@kyamamoto9120" },
			...localeMeta(SITE_URL, location.pathname),
		];
	};
