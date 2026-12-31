import type { Copy } from "~/copy";
import { currentCopy } from "./locale";

/** ページのタイトルと、検索に載せない指定。 */
export function pageMeta(title?: (copy: Copy) => string) {
	const copy = currentCopy();
	const { site } = copy.common;
	return [
		{ title: title ? `${title(copy)} | ${site}` : site },
		{ name: "robots", content: "noindex,nofollow" },
	];
}
