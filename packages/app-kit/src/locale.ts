import type { Locale } from "./copy";

// 検索に出るアプリは、言語ごとに URL を分ける。日本語はもとの URL、英語は /en の下。

/** パスの言語 */
export const localeOf = (pathname: string): Locale =>
	/^\/en(\/|$)/.test(pathname) ? "en" : "ja";

/** パスから言語を外す */
export const basePath = (pathname: string): string =>
	localeOf(pathname) === "en" ? pathname.slice(3) || "/" : pathname;

/** 言語の付いていないパスを、その言語のパスにする */
export const localePath = (locale: Locale, path: string): string =>
	locale === "en" ? `/en${path}` : path;

/**
 * このページの正式な URL と、もう一方の言語のページを検索エンジンに伝える meta。
 * 静的な HTML は末尾に / の付いた URL で配信されるので、それに合わせる。
 */
export function localeMeta(origin: string, pathname: string) {
	const path = basePath(pathname).replace(/\/?$/, "/");
	const href = (locale: Locale) =>
		new URL(localePath(locale, path), origin).href;
	const link = (rel: string, href: string, hrefLang?: string) => ({
		tagName: "link",
		rel,
		href,
		...(hrefLang && { hrefLang }),
	});
	const url = href(localeOf(pathname));
	return [
		{ property: "og:url", content: url },
		link("canonical", url),
		link("alternate", href("ja"), "ja"),
		link("alternate", href("en"), "en"),
		link("alternate", href("en"), "x-default"),
	];
}
