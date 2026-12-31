// 記事の部品の並びを Markdown にする。note のエディタにそのまま貼れる形で、
// 埋め込みは URL だけの 1 行（貼るとカードになる）。

import type { Block, Inline } from "./parse";

// 日本語の本文で困るのは、記法とぶつかる記号だけ。避けすぎると読みにくいので絞る
const escapeText = (text: string) => text.replace(/([\\`*[\]<])/g, "\\$1");

const inlineToMd = (inline: Inline[], escaping = true): string =>
	inline
		.map((node) => {
			switch (node.t) {
				case "text":
					return escaping ? escapeText(node.v) : node.v;
				case "br":
					return "  \n";
				case "strong":
					return `**${inlineToMd(node.children, escaping)}**`;
				case "em":
					return `*${inlineToMd(node.children, escaping)}*`;
				case "code":
					return `\`${inlineToMd(node.children, false)}\``;
				case "link": {
					const label = inlineToMd(node.children, escaping);
					if (!node.href) return label;
					return label.replace(/\\(.)/g, "$1") === node.href
						? node.href
						: `[${label}](${node.href})`;
				}
			}
			return "";
		})
		.join("");

/** 「- 」などで始まる本文が、記法に化けるのを防ぐ */
const guardLineStarts = (text: string) =>
	text.replace(/^(\s*)([-+>]|#{1,6}\s|\d+\.)/gm, "$1\\$2");

const prefixLines = (text: string, prefix: string) =>
	text
		.split("\n")
		.map((l) => (l === "" ? prefix.trimEnd() : prefix + l))
		.join("\n");

const captionToMd = (caption: Inline[]) =>
	inlineToMd(caption)
		.replace(/\s*\n\s*/g, " ")
		.trim();

function blockToMd(block: Block, imagePath: (src: string) => string): string {
	switch (block.kind) {
		case "heading":
			return `${"#".repeat(block.level)} ${inlineToMd(block.inline).replace(/\s+/g, " ").trim()}`;
		case "paragraph":
			return guardLineStarts(inlineToMd(block.inline).trim());
		case "image": {
			const image = `![${escapeText(block.alt)}](${imagePath(block.src)})`;
			const linked = block.link ? `[${image}](${block.link})` : image;
			const caption = captionToMd(block.caption);
			return caption ? `${linked}\n*${caption}*` : linked;
		}
		case "embed":
			return block.url;
		case "quote": {
			const quoted = prefixLines(
				block.blocks.map((b) => blockToMd(b, imagePath)).join("\n\n"),
				"> ",
			);
			const caption = captionToMd(block.caption);
			return caption ? `${quoted}\n*${caption}*` : quoted;
		}
		case "list":
			return block.items
				.map((item, i) => {
					const marker = block.ordered ? `${i + 1}. ` : "- ";
					return prefixLines(
						inlineToMd(item).trim(),
						" ".repeat(marker.length),
					).replace(/^\s+/, marker);
				})
				.join("\n");
		case "code": {
			// 中に ``` があるときは、それより長い囲みにする
			const longest = Math.max(
				0,
				...[...block.text.matchAll(/`+/g)].map((m) => m[0].length),
			);
			const fence = "`".repeat(Math.max(3, longest + 1));
			return `${fence}\n${block.text}\n${fence}`;
		}
		case "hr":
			return "---";
		case "unknown":
			return `<!-- unknown: ${block.tag} -->\n${guardLineStarts(escapeText(block.text))}`;
	}
}

export const toMarkdown = (
	blocks: Block[],
	imagePath: (src: string) => string,
) =>
	`${blocks
		.map((b) => blockToMd(b, imagePath))
		.filter(Boolean)
		.join("\n\n")}\n`;
