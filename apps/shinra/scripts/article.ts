/**
 * Wikipedia の記事を手元で引く。
 *
 *   bun scripts/article.ts fetch 記事名...     まだない記事を取る（まとめて渡すほど速い）
 *   bun scripts/article.ts read 記事名 [語句...] 語句の前後を出す。語句がなければ冒頭を出す
 *   bun scripts/article.ts lines 記事名 正規表現   当てはまる行を出す（年表の記事向け）
 *   bun scripts/article.ts find 語句            手元の記事から、語句を含むものを探す
 */
import { fetchTexts, findTitles, readPage } from "./wikipedia";

const [command, ...args] = process.argv.slice(2);
const HEAD = 1500;
const AROUND = 80;
const MAX_HITS = 4;
const MAX_LINES = 200;

async function textOf(title: string) {
	await fetchTexts([title]);
	const page = readPage(title);
	if (page?.usable !== 1) {
		console.log(`記事がないか、曖昧さ回避ページです: ${title}`);
		return undefined;
	}
	return page.text ?? "";
}

if (command === "fetch" && args.length > 0) {
	await fetchTexts(args);
	for (const t of args) {
		const page = readPage(t);
		console.log(`${page?.usable === 1 ? page.text?.length : "なし"}\t${t}`);
	}
} else if (command === "read" && args[0]) {
	const text = await textOf(args[0]);
	if (text !== undefined) {
		if (args.length === 1) console.log(text.slice(0, HEAD));
		for (const word of args.slice(1)) {
			const hits: string[] = [];
			for (
				let at = text.indexOf(word);
				at >= 0 && hits.length < MAX_HITS;
				at = text.indexOf(word, at + word.length)
			)
				hits.push(
					text
						.slice(Math.max(0, at - AROUND), at + word.length + AROUND)
						.replace(/\n/g, " "),
				);
			console.log(`■${word}: ${hits.length || "なし"}`);
			for (const h of hits) console.log(`  …${h}`);
		}
	}
} else if (command === "lines" && args[1]) {
	const text = await textOf(args[0]);
	const pattern = new RegExp(args[1]);
	const lines = (text ?? "").split("\n").filter((l) => pattern.test(l));
	console.log(lines.slice(0, MAX_LINES).join("\n"));
	console.log(`（${lines.length} 行）`);
} else if (command === "find" && args[0]) {
	console.log(findTitles(args[0]).join("\n") || "なし");
} else {
	console.error("使い方は、このファイルの先頭にあります。");
	process.exit(1);
}
