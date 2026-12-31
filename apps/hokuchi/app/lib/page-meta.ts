import type { Copy } from "~/copy";
import { currentCopy } from "./locale";

/** ページのタイトル。中身は本人だけのものなので、検索に載せるのはトップだけ */
export function pageMeta(title: (copy: Copy) => string) {
	const copy = currentCopy();
	return [
		{ title: `${title(copy)} | ${copy.site.name}` },
		{ name: "robots", content: "noindex" },
	];
}
