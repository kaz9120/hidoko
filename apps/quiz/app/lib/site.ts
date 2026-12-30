export const SITE_NAME = "教養クイズ";
export const SITE_URL = "https://quiz.y-kaz.com/";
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
		{ property: "og:image", content: `${SITE_URL}og/site.jpg` },
		{ name: "twitter:card", content: "summary_large_image" },
		{ name: "twitter:site", content: "@kyamamoto9120" },
	];
};
