// 作品の Markdown を読む。扱うのは、記事で使う書き方（workers/notes/markdown.ts が出すもの）と、
// 構成の案や材料で使う表。

export type Block =
	| { kind: "heading"; level: number; text: string }
	| { kind: "paragraph"; text: string }
	| { kind: "code"; text: string }
	| { kind: "quote"; blocks: Block[] }
	| { kind: "list"; ordered: boolean; items: string[] }
	| { kind: "table"; head: string[]; rows: string[][] }
	| {
			kind: "image";
			alt: string;
			src: string;
			link: string | null;
			caption: string;
	  }
	| { kind: "embed"; url: string }
	| { kind: "hr" };

const IMAGE = /^(?:\[)?!\[([^\]]*)\]\(([^)\s]+)\)(?:\]\(([^)\s]+)\))?\s*$/;
const CAPTION = /^\*([^*].*)\*\s*$/;
const BARE_URL = /^https?:\/\/\S+$/;
const LIST = /^(?:- |\d+\. )/;
const HR = /^---+\s*$/;
/** 表の 2 行目。列を区切る線 */
const TABLE_RULE = /^\|?\s*:?-+:?\s*(?:\|\s*:?-+:?\s*)*\|?\s*$/;
const STARTS_BLOCK = /^(?:#{1,6} |>|```|---+\s*$|- |\d+\. |<!--)/;

/** 表の 1 行をセルに分ける。セルの中の縦棒は「\|」と書いてある */
const cellsOf = (line: string) =>
	line
		.trim()
		.replace(/^\|/, "")
		.replace(/(?<!\\)\|$/, "")
		.split(/(?<!\\)\|/)
		.map((cell) => cell.trim().replace(/\\\|/g, "|"));

export function parseMarkdown(markdown: string): Block[] {
	return parseLines(markdown.replace(/\r\n?/g, "\n").split("\n"));
}

function parseLines(lines: string[]): Block[] {
	const blocks: Block[] = [];
	let i = 0;
	const at = (n: number) => lines[n] ?? "";
	/** test に合う間の行を取り出す */
	const take = (test: (line: string) => boolean) => {
		const from = i;
		while (i < lines.length && test(at(i))) i++;
		return lines.slice(from, i);
	};
	/** n 行目から表が始まるか。縦棒だけの文を表にしないよう、列の数も見る */
	const startsTable = (n: number) =>
		at(n).includes("|") &&
		at(n + 1).includes("|") &&
		TABLE_RULE.test(at(n + 1)) &&
		cellsOf(at(n)).length === cellsOf(at(n + 1)).length;
	while (i < lines.length) {
		const line = at(i);
		if (line.trim() === "") {
			i++;
			continue;
		}
		const fence = /^`{3,}/.exec(line)?.[0];
		if (fence) {
			i++;
			blocks.push({
				kind: "code",
				text: take((l) => l !== fence).join("\n"),
			});
			i++;
			continue;
		}
		if (line.startsWith("<!--")) {
			take((l) => !l.includes("-->"));
			i++;
			continue;
		}
		const heading = /^(#{1,6}) (.*)$/.exec(line);
		if (heading) {
			blocks.push({
				kind: "heading",
				level: heading[1]?.length ?? 1,
				text: heading[2] ?? "",
			});
			i++;
			continue;
		}
		if (HR.test(line)) {
			blocks.push({ kind: "hr" });
			i++;
			continue;
		}
		if (line.startsWith(">")) {
			const inner = take((l) => l.startsWith(">"));
			blocks.push({
				kind: "quote",
				blocks: parseLines(inner.map((l) => l.replace(/^> ?/, ""))),
			});
			continue;
		}
		if (LIST.test(line)) {
			const items: string[] = [];
			const ordered = !line.startsWith("- ");
			while (i < lines.length && LIST.test(at(i))) {
				const first = at(i).replace(LIST, "");
				i++;
				const rest = take((l) => /^\s+\S/.test(l)).map((l) => l.trim());
				items.push([first, ...rest].join("\n"));
			}
			blocks.push({ kind: "list", ordered, items });
			continue;
		}
		if (startsTable(i)) {
			const head = cellsOf(line);
			i += 2;
			const rows = take((l) => l.includes("|") && !STARTS_BLOCK.test(l)).map(
				// セルの数が見出しと違う行も、列をそろえる
				(l) => {
					const cells = cellsOf(l);
					return head.map((_, n) => cells[n] ?? "");
				},
			);
			blocks.push({ kind: "table", head, rows });
			continue;
		}
		const image = IMAGE.exec(line);
		if (image) {
			i++;
			const caption = CAPTION.exec(at(i))?.[1];
			if (caption) i++;
			blocks.push({
				kind: "image",
				alt: image[1] ?? "",
				src: image[2] ?? "",
				link: image[3] ?? null,
				caption: caption ?? "",
			});
			continue;
		}
		if (BARE_URL.test(line.trim())) {
			blocks.push({ kind: "embed", url: line.trim() });
			i++;
			continue;
		}
		// 1 行目は、どの形にも合わなかったので段落になる
		i++;
		const rest = take(
			(l) =>
				l.trim() !== "" &&
				!startsTable(i) &&
				!STARTS_BLOCK.test(l) &&
				!IMAGE.test(l) &&
				!BARE_URL.test(l.trim()),
		);
		blocks.push({ kind: "paragraph", text: [line, ...rest].join("\n") });
	}
	return blocks;
}

export type Inline =
	| { kind: "text" | "strong" | "em" | "code"; text: string }
	| { kind: "link"; text: string; url: string }
	| { kind: "break" };

const INLINE =
	/\\(?<escaped>.)|`(?<code>[^`]+)`|\[(?<label>(?:\\.|[^\]\\])+)\]\((?<url>[^)\s]+)\)|(?<bare>https?:\/\/[^\s<)\]]+)|\*\*(?<strong>(?:\\.|[^*\\])+)\*\*|\*(?<em>(?:\\.|[^*\n\\])+)\*(?!\*)|(?<br> {2}\n)/g;

const unescaped = (text: string) => text.replace(/\\(.)/g, "$1");

export function parseInline(text: string): Inline[] {
	const parts: Inline[] = [];
	const add = (part: Inline) => {
		const last = parts.at(-1);
		if (part.kind === "text" && last?.kind === "text") last.text += part.text;
		else parts.push(part);
	};
	let from = 0;
	for (const match of text.matchAll(INLINE)) {
		const g = match.groups ?? {};
		if (match.index > from) {
			add({ kind: "text", text: text.slice(from, match.index) });
		}
		from = match.index + match[0].length;
		if (g.escaped) add({ kind: "text", text: g.escaped });
		else if (g.code) add({ kind: "code", text: g.code });
		else if (g.label && g.url) {
			add({ kind: "link", text: unescaped(g.label), url: unescaped(g.url) });
		} else if (g.bare) add({ kind: "link", text: g.bare, url: g.bare });
		else if (g.strong) add({ kind: "strong", text: unescaped(g.strong) });
		else if (g.em) add({ kind: "em", text: unescaped(g.em) });
		else add({ kind: "break" });
	}
	if (from < text.length) add({ kind: "text", text: text.slice(from) });
	return parts;
}

/** 開いてよいリンクか。javascript: などは開かせない */
export const isSafeUrl = (url: string) => /^(?:https?:|mailto:)/i.test(url);
