export const SITE_NAME = "森羅ドリル";
export const SITE_URL = "https://shinra.y-kaz.com/";
export const SITE_DESCRIPTION =
	"知識検定の対策用に作った4択の問題集。10ジャンルと2026年の時事の問題を、解説とWikipediaの記事で周りの知識ごと学べます。";

export const pageMeta = (title?: string, description = SITE_DESCRIPTION) => {
	const full = title
		? `${title} | ${SITE_NAME}`
		: `${SITE_NAME} — 知識検定の対策問題集`;
	return [
		{ title: full },
		{ name: "description", content: description },
		{ property: "og:title", content: full },
		{ property: "og:description", content: description },
		{ property: "og:type", content: "website" },
		{ property: "og:url", content: SITE_URL },
		{ name: "twitter:card", content: "summary" },
		{ name: "twitter:site", content: "@kyamamoto9120" },
	];
};
