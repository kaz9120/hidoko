// note の本文を、記事の部品の並びにする。知らないタグは捨てずに unknown として残す。

import {
	type ElementNode,
	find,
	findAll,
	type Node,
	parseHtml,
	textOf,
} from "./html";

export type Inline =
	| { t: "text"; v: string }
	| { t: "br" }
	| { t: "link"; href: string; children: Inline[] }
	| { t: "strong" | "em" | "code"; children: Inline[] };

export type Block =
	| { kind: "paragraph"; inline: Inline[] }
	| { kind: "heading"; level: number; inline: Inline[] }
	| {
			kind: "image";
			src: string;
			alt: string;
			link: string | null;
			caption: Inline[];
	  }
	| { kind: "embed"; url: string }
	| { kind: "quote"; blocks: Block[]; caption: Inline[] }
	| { kind: "list"; ordered: boolean; items: Inline[][] }
	| { kind: "code"; text: string }
	| { kind: "hr" }
	| { kind: "unknown"; tag: string; text: string };

/** note の API が返す記事のうち、読む分 */
export interface NoteSource {
	key: string;
	name: string;
	body: string;
	note_url: string;
	publish_at: string;
	eyecatch: string | null;
	hashtags: string[];
	embedded_contents: { key: string; url: string }[];
	[key: string]: unknown;
}

const INLINE_TAGS: Record<string, "strong" | "em" | "code"> = {
	...{ strong: "strong", b: "strong" },
	...{ em: "em", i: "em", code: "code" },
};

function inlineOf(nodes: Node[]): Inline[] {
	return nodes.flatMap((n): Inline[] => {
		if (n.type === "text") {
			// note は &nbsp; を多用する。Markdown では見えない差になるので、ふつうの空白に寄せる
			const v = n.value.replaceAll("\u00a0", " ");
			return v ? [{ t: "text", v }] : [];
		}
		const children = inlineOf(n.children);
		if (n.tag === "br") return [{ t: "br" }];
		if (n.tag === "a") {
			return [{ t: "link", href: n.attrs.href ?? "", children }];
		}
		const t = INLINE_TAGS[n.tag];
		return t ? [{ t, children }] : children;
	});
}

const isBlank = (inline: Inline[]) =>
	inline.every((x) => x.t === "br" || (x.t === "text" && !x.v.trim()));

export function parseNote(note: NoteSource): Block[] {
	const urls = new Map(note.embedded_contents.map((e) => [e.key, e.url]));

	/** 画像、埋め込み、引用のどれか */
	function figure(node: ElementNode): Block {
		if (node.attrs["embedded-service"]) {
			const key = node.attrs["embedded-content-key"] ?? "";
			return {
				kind: "embed",
				url: urls.get(key) || (node.attrs["data-src"] ?? ""),
			};
		}
		const inline = inlineOf(find(node.children, "figcaption")?.children ?? []);
		const caption = isBlank(inline) ? [] : inline;
		const img = find(node.children, "img");
		if (img) {
			// note では画像そのものにリンクを張れる
			const anchor = findAll(
				node.children,
				(n) => n.tag === "a" && find(n.children, "img") === img,
			)[0];
			return {
				kind: "image",
				src: img.attrs.src ?? "",
				alt: img.attrs.alt ?? "",
				link: anchor?.attrs.href || null,
				caption,
			};
		}
		const quote = find(node.children, "blockquote");
		if (quote)
			return { kind: "quote", blocks: blocksOf(quote.children), caption };
		return { kind: "unknown", tag: "figure", text: textOf([node]).trim() };
	}

	function blocksOf(nodes: Node[]): Block[] {
		return nodes.flatMap((n): Block[] => {
			if (n.type === "text") {
				return n.value.trim()
					? [{ kind: "paragraph", inline: inlineOf([n]) }]
					: [];
			}
			const heading = n.tag.match(/^h([1-6])$/);
			if (heading) {
				return [
					{
						kind: "heading",
						level: Number(heading[1]),
						inline: inlineOf(n.children),
					},
				];
			}
			switch (n.tag) {
				case "p": {
					const inline = inlineOf(n.children);
					return isBlank(inline) ? [] : [{ kind: "paragraph", inline }];
				}
				case "figure":
					return [figure(n)];
				case "blockquote":
					return [{ kind: "quote", blocks: blocksOf(n.children), caption: [] }];
				case "ul":
				case "ol":
					return [
						{
							kind: "list",
							ordered: n.tag === "ol",
							items: n.children.flatMap((c) =>
								c.type === "element" && c.tag === "li"
									? [inlineOf(c.children)]
									: [],
							),
						},
					];
				case "pre":
					return [{ kind: "code", text: textOf([n]).replace(/\n$/, "") }];
				case "hr":
					return [{ kind: "hr" }];
				// 目次は note が見出しから作る。記事の中身ではない
				case "table-of-contents":
				case "br":
					return [];
				default:
					return [{ kind: "unknown", tag: n.tag, text: textOf([n]).trim() }];
			}
		});
	}
	return blocksOf(parseHtml(note.body));
}
