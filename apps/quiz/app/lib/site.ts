import type { Locale } from "app-kit/copy";
import { localeMeta, localeOf } from "app-kit/locale";
import { type Copy, getCopy } from "~/copy";

export const SITE_URL = "https://quiz.y-kaz.com/";

/** ページの meta。pick で、文言の中のページの名前と説明を選ぶ。省くとサイト全体のものになる */
export const pageMeta =
	(pick?: (copy: Copy) => { page: string; description?: string }) =>
	({ location }: { location: { pathname: string } }) => {
		const locale = localeOf(location.pathname);
		const copy = getCopy(locale);
		const page = pick?.(copy);
		const title = page ? `${page.page} | ${copy.site.name}` : copy.site.title;
		const description = page?.description ?? copy.site.description;
		return [
			{ title },
			{ name: "description", content: description },
			{ property: "og:title", content: title },
			{ property: "og:description", content: description },
			{ property: "og:type", content: "website" },
			{
				property: "og:image",
				content: new URL(ogImage(locale, "site"), SITE_URL).href,
			},
			{ name: "twitter:card", content: "summary_large_image" },
			{ name: "twitter:site", content: "@kyamamoto9120" },
			...localeMeta(SITE_URL, location.pathname),
		];
	};

/** リンクを貼ったときに出る画像。scripts/draw-og.ts で作る */
export const ogImage = (locale: Locale, name: string) =>
	`${ogDir(locale)}${name}.jpg`;

export const ogDir = (locale: Locale) => `/og/${locale === "en" ? "en/" : ""}`;
