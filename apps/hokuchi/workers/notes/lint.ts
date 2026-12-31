// 日本語の記事の、数えて分かる癖だけを挙げる。読みやすいか、面白いかは人が決める。
// 目安の値は、作者の公開済みの記事 66 本を測って決めた。

export interface Finding {
	severity: "error" | "warn" | "info";
	id: string;
	message: string;
	/** 本文の中の、該当する所を探すための文字 */
	at?: string;
}

/** 地の文の段落。見出し、画像、引用、コード、URL だけの行、コメントは除く */
export function proseBlocks(body: string): string[] {
	return body
		.replace(/<!--[\s\S]*?-->/g, "")
		.replace(/^(`{3,})[^\n]*\n[\s\S]*?^\1$/gm, "")
		.split(/\n\s*\n/)
		.map((b) => b.trim())
		.filter(
			(b) =>
				b && !/^(#{1,6} |!\[|\[!\[|> |\||---$|\*[^*]|https?:\/\/\S+$)/.test(b),
		)
		.map((b) =>
			b.replace(/\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/\\(.)/g, "$1"),
		);
}

const sentencesOf = (paragraph: string) =>
	paragraph
		.split(/(?<=[。！？])|\n/)
		.map((s) => s.trim())
		.filter(Boolean);

const length = (text: string) => text.replace(/\s/g, "").length;
const count = (text: string, word: string) => text.split(word).length - 1;
const median = (values: number[]) =>
	[...values].sort((a, b) => a - b)[Math.floor(values.length / 2)] ?? 0;

const WORDS: {
	severity: Finding["severity"];
	id: string;
	message: string;
	words: string[];
}[] = [
	{
		severity: "warn",
		id: "high-calorie",
		message: "強すぎる語",
		words: [
			...["圧倒的", "革命的", "究極", "最強", "驚異的", "劇的", "抜群"],
			...["格段", "飛躍的", "画期的", "待望", "とにかく凄い", "神ってる"],
		],
	},
	{
		severity: "error",
		id: "superlative",
		message: "客観的な根拠がなければ使わない最上級",
		words: [
			...["No.1", "ナンバーワン", "世界初", "業界初", "唯一無二", "最高峰"],
		],
	},
	{
		severity: "warn",
		id: "ai-phrase",
		message: "型どおりの言い回し",
		words: [
			...["本記事では", "ご紹介します", "ご紹介しました"],
			...["いかがでしたでしょうか", "することが重要です"],
			...["と言えるでしょう", "以下の通りです", "については以下"],
			...["することができます", "していきたいと思います"],
			"なのではないでしょうか",
		],
	},
	{
		severity: "warn",
		id: "sympathy-seeking",
		message: "読者に共感を求める言い方",
		words: [
			...["ですよね？", "ではないでしょうか？", "共感していただける"],
			...["皆さんも", "みなさんも", "一緒に頑張り"],
		],
	},
	{
		severity: "warn",
		id: "affected",
		message: "気取った言い回し",
		words: [
			...["という確信に至", "という結論に達", "を断言でき"],
			...["私の持論では", "言うまでもなく", "ご存知のとおり"],
		],
	},
];
const HEDGES = [
	...["かもしれません", "かもしれない", "と思います", "と思う"],
	...["気がします", "感じています", "ように思います"],
];
const SPOKEN = [
	...["結構", "相当", "どんどん", "めちゃくちゃ", "バーッと"],
	...["すごく", "全然"],
];
const EMPTY_HEADINGS = [
	...["おわりに", "はじめに", "まとめ", "最後に", "さいごに"],
	...["前置き", "背景", "おまけ"],
];

export function lintArticle(
	body: string,
	meta: { title: string; tags: string[] },
): Finding[] {
	const findings: Finding[] = [];
	const add = (
		severity: Finding["severity"],
		id: string,
		message: string,
		at?: string,
	) => findings.push({ severity, id, message, ...(at ? { at } : {}) });

	const paragraphs = proseBlocks(body);
	const text = paragraphs.join("\n");
	const first = paragraphs[0];
	const last = paragraphs.at(-1);
	if (!first || !last) {
		add("error", "empty", "地の文が 1 段落もない");
		return findings;
	}
	const sentences = paragraphs.flatMap(sentencesOf);
	const chars = length(text);

	// 文と段落の長さ
	for (const s of sentences) {
		const n = length(s);
		if (n > 80) add("warn", "sentence-too-long", `1 文が ${n} 字`, s);
	}
	const long = sentences.filter((s) => length(s) > 60).length;
	if (long / sentences.length > 0.15) {
		add(
			"info",
			"long-sentences",
			`60 字を超える文が ${Math.round((long / sentences.length) * 100)}%（目安は 3%）`,
		);
	}
	for (const p of paragraphs) {
		const n = length(p);
		if (n > 120) {
			add(
				n > 200 ? "warn" : "info",
				"paragraph-long",
				`1 段落が ${n} 字`,
				p.slice(0, 30),
			);
		}
	}

	// 言い回し
	for (const { severity, id, message, words } of WORDS) {
		for (const w of words) {
			if (text.includes(w)) add(severity, id, `${message}「${w}」`, w);
		}
	}
	const hedges = HEDGES.reduce((n, w) => n + count(text, w), 0);
	const rate = (hedges / chars) * 1000;
	if (hedges >= 4 && rate > 4) {
		add(
			"warn",
			"hedging",
			`「と思います」「かもしれません」などが千字あたり ${rate.toFixed(1)} 回（目安は 1.6 回）。体験と事実は言い切る`,
		);
	}
	for (const p of paragraphs) {
		const n = HEDGES.reduce((sum, w) => sum + count(p, w), 0);
		if (n >= 2) {
			add(
				"info",
				"hedge-paragraph",
				`同じ段落に、ぼかす言い方が ${n} 回`,
				p.slice(0, 30),
			);
		}
	}
	for (const w of SPOKEN) {
		const n = count(text, w);
		if (n >= 2) add("warn", "spoken", `話し言葉の「${w}」が ${n} 回`, w);
	}
	let thoughts = 0;
	let short = 0;
	for (const s of sentences) {
		thoughts = /(と思いました|と感じました)[。！]?$/.test(s) ? thoughts + 1 : 0;
		if (thoughts === 2) {
			add("warn", "thought-run", "「〜と思いました」で終わる文が続く", s);
		}
		short = length(s) <= 15 ? short + 1 : 0;
		if (short === 4) add("warn", "short-run", "15 字以下の文が 4 つ続く", s);
	}

	// 文末。全文が常体の記事は、書き手が選んだ文体なので見ない
	const ended = sentences.filter((s) => /[。！？]$/.test(s));
	const plain =
		ended.filter(
			(s) => !/(です|ます|ました|ません|でした|でしょう)[。！？]$/.test(s),
		).length / (ended.length || 1);
	if (ended.length >= 15 && plain > 0.25 && plain < 0.7) {
		add(
			"warn",
			"mixed-endings",
			`「です・ます」の記事に、常体の文が ${Math.round(plain * 100)}% 混ざっている`,
		);
	}

	// 冒頭と結び
	if (
		/^(本記事|この記事)(は|では)/.test(first) &&
		!/Advent Calendar|アドベントカレンダー|adventar\.org/i.test(first)
	) {
		add(
			"warn",
			"opening-boilerplate",
			"記事の説明から始まっている。場面から入る",
			first.slice(0, 30),
		);
	}
	if (length(first) > 160) {
		add(
			"warn",
			"opening-heavy",
			`冒頭の段落が ${length(first)} 字（目安は 44 字）`,
			first.slice(0, 30),
		);
	}
	if (length(last) > 120 || sentencesOf(last).length > 3) {
		add(
			"warn",
			"closing-heavy",
			`結びが ${sentencesOf(last).length} 文、${length(last)} 字（目安は 38 字）`,
			last.slice(0, 30),
		);
	}
	if (
		/(いきたいと思います|と思っています|願いです|大切にしていきたい)[。！]?$/.test(
			last,
		)
	) {
		add(
			"warn",
			"closing-poem",
			"結びが抱負で終わっている。次にすることか、一番言いたいことで終える",
			last.slice(0, 30),
		);
	}

	// 漢字の詰まり
	const kana = text.match(/[ぁ-ゟ]/g)?.length ?? 0;
	const kanji = text.match(/[一-鿿]/g)?.length ?? 0;
	if (kana + kanji > 200 && kanji / (kana + kanji) > 0.42) {
		add(
			"warn",
			"kanji-dense",
			`漢字が ${Math.round((kanji / (kana + kanji)) * 100)}%（目安は 33%）`,
		);
	}

	for (const m of body.matchAll(/^#{2,3} (.+)$/gm)) {
		const heading = (m[1] ?? "").trim().replace(/\\(.)/g, "$1");
		if (EMPTY_HEADINGS.includes(heading)) {
			add("info", "heading-empty", `見出し「${heading}」に中身がない`, heading);
		}
		if (length(heading) > 40) {
			add("info", "heading-long", `見出しが ${length(heading)} 字`, heading);
		}
	}
	for (const m of body.matchAll(/<!--\s*TODO[:：]?\s*([\s\S]*?)-->/g)) {
		add("warn", "todo", `書き残し: ${(m[1] ?? "").trim()}`);
	}
	if ([...meta.title].length > 40) {
		add("info", "title-long", `題が ${[...meta.title].length} 字`);
	}
	if (meta.tags.length > 5) {
		add("info", "tags", `タグが ${meta.tags.length} 個（目安は 2〜5 個）`);
	}
	return findings;
}

export function articleStats(body: string) {
	const paragraphs = proseBlocks(body);
	const sentences = paragraphs.flatMap(sentencesOf);
	return {
		characters: length(paragraphs.join("")),
		paragraphs: paragraphs.length,
		sentences: sentences.length,
		medianSentence: median(sentences.map(length)),
		images: body.match(/^!\[|^\[!\[/gm)?.length ?? 0,
		headings: body.match(/^#{2,3} /gm)?.length ?? 0,
	};
}
