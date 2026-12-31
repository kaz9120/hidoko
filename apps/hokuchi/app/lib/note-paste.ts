// 記事を note のエディタに貼れる形にする。note は Markdown を貼ると見出しや強調を読み取るが、
// 画像の行が 1 つでもあると、全体がただの文字として入る。画像は貼っても入らないので、場所を
// 示す行に置き換える。

import { fill } from "app-kit/copy";
import type { Copy } from "~/copy";

const IMAGE =
	/^(?:\[)?!\[[^\]]*\]\(([^)\s]+)\)(?:\]\([^)\s]+\))?[ \t]*\n?(?:\*([^\n]*)\*[ \t]*(?:\n|$))?/gm;

const plain = (text: string) =>
	text
		.replace(/\[([^\]]*)\]\(([^)]*)\)/g, "$1 ($2)")
		.replace(/\\(.)/g, "$1")
		.trim();

export function toNotePaste({ article }: Copy, markdown: string) {
	// コメントは、書いている間の覚え書き
	const body = markdown.replace(/<!--[\s\S]*?-->\n?/g, "");
	const total = body.match(IMAGE)?.length ?? 0;
	let number = 0;
	const text = body.replace(IMAGE, (_, src: string, caption?: string) => {
		number += 1;
		const values = { number, total, file: src.split("/").pop() ?? src };
		const line = caption
			? fill(article.noteCaption, { ...values, caption: plain(caption) })
			: fill(article.noteImage, values);
		return `${line}\n`;
	});
	return {
		text: `${text.replace(/\n{3,}/g, "\n\n").trim()}\n`,
		images: total,
	};
}
