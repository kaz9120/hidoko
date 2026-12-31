// note の本文の HTML を読む最小のパーサ。使われるタグが限られているので、依存を足さずに木にする。
// 知らないタグも捨てずに要素として残す。

export interface TextNode {
	type: "text";
	value: string;
}
export interface ElementNode {
	type: "element";
	tag: string;
	attrs: Record<string, string>;
	children: Node[];
}
export type Node = TextNode | ElementNode;

const VOID = new Set(["br", "img", "hr", "input", "meta", "link", "source"]);
const RAW_TEXT = new Set(["script", "style"]);

const NAMED_ENTITIES: Record<string, string> = {
	...{ amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: "\u00a0" },
	...{ mdash: "—", ndash: "–", hellip: "…", laquo: "«", raquo: "»" },
	...{ ldquo: "“", rdquo: "”", lsquo: "‘", rsquo: "’", middot: "·" },
	...{ bull: "•", copy: "©", reg: "®", trade: "™", deg: "°", times: "×" },
	...{ divide: "÷", yen: "¥", euro: "€", pound: "£", sect: "§" },
};

export const decodeEntities = (text: string) =>
	text.replace(
		/&(#x?[0-9a-fA-F]+|[a-zA-Z][a-zA-Z0-9]*);/g,
		(whole, body: string) => {
			if (!body.startsWith("#")) return NAMED_ENTITIES[body] ?? whole;
			const code = /^#x/i.test(body)
				? Number.parseInt(body.slice(2), 16)
				: Number.parseInt(body.slice(1), 10);
			return code <= 0x10ffff ? String.fromCodePoint(code) : whole;
		},
	);

function parseAttrs(source: string): Record<string, string> {
	const attrs: Record<string, string> = {};
	for (const m of source.matchAll(
		/([-a-zA-Z_:][-a-zA-Z0-9_:.]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g,
	)) {
		attrs[(m[1] ?? "").toLowerCase()] = decodeEntities(
			m[2] ?? m[3] ?? m[4] ?? "",
		);
	}
	return attrs;
}

export function parseHtml(html: string): Node[] {
	const root: ElementNode = {
		type: "element",
		tag: "#root",
		attrs: {},
		children: [],
	};
	const stack = [root];
	const top = () => stack[stack.length - 1] as ElementNode;
	const pushText = (raw: string) => {
		if (raw) top().children.push({ type: "text", value: decodeEntities(raw) });
	};
	const after = (index: number, length: number) =>
		index === -1 ? html.length : index + length;

	let i = 0;
	while (i < html.length) {
		const lt = html.indexOf("<", i);
		if (lt === -1) {
			pushText(html.slice(i));
			break;
		}
		pushText(html.slice(i, lt));
		if (html.startsWith("<!--", lt)) {
			i = after(html.indexOf("-->", lt + 4), 3);
			continue;
		}
		const gt = html.indexOf(">", lt);
		if (html.startsWith("<!", lt)) {
			i = after(gt, 1);
			continue;
		}
		if (gt === -1) {
			pushText(html.slice(lt));
			break;
		}
		const inner = html.slice(lt + 1, gt);
		i = gt + 1;

		if (inner.startsWith("/")) {
			const tag = inner.slice(1).trim().toLowerCase();
			// 対応する開始タグまで遡って閉じる
			const depth = stack.findLastIndex((n) => n.tag === tag);
			if (depth > 0) stack.length = depth;
			continue;
		}
		const selfClosing = inner.endsWith("/");
		const body = selfClosing ? inner.slice(0, -1) : inner;
		const space = body.search(/\s/);
		const tag = (space === -1 ? body : body.slice(0, space)).toLowerCase();
		const node: ElementNode = {
			type: "element",
			tag,
			attrs: space === -1 ? {} : parseAttrs(body.slice(space)),
			children: [],
		};
		top().children.push(node);
		if (RAW_TEXT.has(tag)) {
			const close = html.toLowerCase().indexOf(`</${tag}`, i);
			const end = close === -1 ? html.length : close;
			node.children.push({ type: "text", value: html.slice(i, end) });
			i = after(html.indexOf(">", end), 1);
		} else if (!VOID.has(tag) && !selfClosing) stack.push(node);
	}
	return root.children;
}

export const textOf = (nodes: Node[]): string =>
	nodes
		.map((n) =>
			n.type === "text" ? n.value : n.tag === "br" ? "\n" : textOf(n.children),
		)
		.join("");

/** 深さ優先で、条件に合う要素をすべて返す */
export function findAll(
	nodes: Node[],
	match: (node: ElementNode) => boolean,
): ElementNode[] {
	return nodes.flatMap((n) =>
		n.type === "text"
			? []
			: [...(match(n) ? [n] : []), ...findAll(n.children, match)],
	);
}

export const find = (nodes: Node[], tag: string) =>
	findAll(nodes, (n) => n.tag === tag)[0];
