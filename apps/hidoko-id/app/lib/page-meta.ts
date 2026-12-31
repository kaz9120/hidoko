import { copy } from "~/copy";

/** ページのタイトルと、検索に載せない指定。 */
export function pageMeta(title?: string) {
	const { site } = copy.common;
	return [
		{ title: title ? `${title}｜${site}` : site },
		{ name: "robots", content: "noindex,nofollow" },
	];
}
