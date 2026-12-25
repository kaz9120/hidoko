/**
 * 問題データを Wikipedia 日本語版と照合する。
 *
 * - article の記事があり、本文に evidence の語句が含まれること
 * - related の記事があること（曖昧さ回避ページは不可）
 * - 選択肢の重複や、id の重複がないこと
 *
 * 使い方: bun --filter shinra verify:questions
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

interface Question {
	id: string;
	answer: string;
	distractors: string[];
	article: string;
	evidence: string;
	related: string[];
}

interface Page {
	title: string;
	missing?: boolean;
	revisions?: { slots: { main: { content: string } } }[];
	pageprops?: { disambiguation?: string };
}

interface Rename {
	from: string;
	to: string;
}

interface QueryResult {
	pages: Page[];
	normalized?: Rename[];
	redirects?: Rename[];
}

const API = "https://ja.wikipedia.org/w/api.php";
const DATA_DIR = join(import.meta.dir, "../app/data/questions");
const HEADERS = { "User-Agent": "quiz-content-checker/1.0" };

const normalize = (s: string) => s.normalize("NFKC").replace(/[\s,]/g, "");

/** 本文の照合に邪魔なリンクと強調の記号を外す */
const stripMarkup = (s: string) =>
	s
		.replace(/<!--[\s\S]*?-->/g, "")
		.replace(/<ref[^>]*\/>|<ref[\s\S]*?<\/ref>/g, "")
		.replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, "$1")
		.replace(/'{2,}/g, "");

/** 依頼した記事名から、正規化と転送をたどった先の記事名を引く */
function resolver(result: QueryResult) {
	const to = new Map(
		[...(result.normalized ?? []), ...(result.redirects ?? [])].map((r) => [
			r.from,
			r.to,
		]),
	);
	return (title: string) => {
		let t = title;
		for (let hop = 0; hop < 3; hop++) t = to.get(t) ?? t;
		return t;
	};
}

async function query(params: Record<string, string>) {
	const url = `${API}?${new URLSearchParams({
		action: "query",
		format: "json",
		formatversion: "2",
		redirects: "1",
		...params,
	})}`;
	for (let attempt = 0; attempt < 8; attempt++) {
		const res = await fetch(url, {
			headers: HEADERS,
			signal: AbortSignal.timeout(20_000),
		}).catch(() => undefined);
		if (res?.ok) {
			return (await res.json()) as { query: QueryResult };
		}
		const wait = Number(res?.headers.get("retry-after")) || 2 ** attempt;
		console.error(`${res?.status ?? "応答なし"}: ${wait} 秒待って取り直します`);
		await Bun.sleep(wait * 1000);
	}
	throw new Error(`取得できませんでした: ${url}`);
}

const questions = readdirSync(DATA_DIR)
	.filter((f) => f.endsWith(".json"))
	.flatMap(
		(f) => JSON.parse(readFileSync(join(DATA_DIR, f), "utf8")) as Question[],
	);

const problems: string[] = [];

const ids = new Set<string>();
for (const q of questions) {
	if (ids.has(q.id)) problems.push(`${q.id}: id が重複している`);
	ids.add(q.id);
	if (
		q.distractors.length !== 3 ||
		new Set([q.answer, ...q.distractors]).size !== 4
	)
		problems.push(`${q.id}: 選択肢が 4 つそろっていない`);
}

// 記事の存在は 50 件ずつまとめて確かめる
const titles = [
	...new Set(questions.flatMap((q) => [q.article, ...q.related])),
];
const usable = new Set<string>();
for (let i = 0; i < titles.length; i += 50) {
	const batch = titles.slice(i, i + 50);
	const { query: result } = await query({
		prop: "pageprops",
		ppprop: "disambiguation",
		titles: batch.join("|"),
	});
	const resolve = resolver(result);
	const ok = new Set(
		result.pages
			.filter((p) => !p.missing && p.pageprops?.disambiguation === undefined)
			.map((p) => p.title),
	);
	for (const title of batch) {
		if (ok.has(resolve(title))) usable.add(title);
	}
	console.error(`記事名を確認: ${i + batch.length}/${titles.length}`);
	await Bun.sleep(1000);
}
for (const q of questions) {
	for (const t of [q.article, ...q.related]) {
		if (!usable.has(t)) problems.push(`${q.id}: 記事がない「${t}」`);
	}
}

// 本文は wikitext で 10 件ずつまとめて取る。続き（continue）が要るほど大きいときは、残りを取り直す
const extracts = new Map<string, string>();
const articles = [...new Set(questions.map((q) => q.article))].filter((t) =>
	usable.has(t),
);
const queue = [...articles];
while (queue.length > 0) {
	const batch = queue.splice(0, 10);
	const { query: result } = await query({
		prop: "revisions",
		rvprop: "content",
		rvslots: "main",
		titles: batch.join("|"),
	});
	const text = new Map(
		result.pages.map((p) => [p.title, p.revisions?.[0]?.slots.main.content]),
	);
	const resolve = resolver(result);
	for (const title of batch) {
		const content = text.get(resolve(title));
		if (content === undefined) queue.push(title);
		else extracts.set(title, stripMarkup(content));
	}
	console.error(`本文を取得: ${extracts.size}/${articles.length}`);
	await Bun.sleep(1000);
}
for (const q of questions) {
	const text = extracts.get(q.article);
	if (text === undefined) continue;
	if (!normalize(text).includes(normalize(q.evidence)))
		problems.push(`${q.id}: 「${q.article}」に「${q.evidence}」がない`);
}

if (problems.length > 0) {
	console.error(problems.join("\n"));
	console.error(`\n${problems.length} 件の問題があります。`);
	process.exit(1);
}
console.log(
	`${questions.length} 問を照合しました（出典 ${articles.length} 記事、関連を含め ${titles.length} 記事）。`,
);
