/**
 * 問題データを Wikipedia 日本語版と照合する。
 *
 * - article の記事があり、本文に evidence の語句が含まれること
 * - related の記事があること（曖昧さ回避ページは不可）
 * - 選択肢の重複や、id の重複がないこと
 *
 * 取得した記事は .cache/shinra-wikipedia.sqlite に 30 日間残し、次からは新しい記事だけを取りに行く。
 *
 * 使い方: bun --filter shinra verify:questions
 */
import { Database } from "bun:sqlite";
import { mkdirSync, readdirSync, readFileSync } from "node:fs";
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
const CACHE_DIR = join(import.meta.dir, "../../../.cache");
const CACHE_MS = 30 * 24 * 60 * 60 * 1000;
/** 1 回の依頼で本文を取る記事の数。回数の制限（1 分に 10 回ほど）が厳しいので、まとめて取る */
const TEXT_BATCH = 30;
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
			signal: AbortSignal.timeout(60_000),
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

mkdirSync(CACHE_DIR, { recursive: true });
const db = new Database(join(CACHE_DIR, "shinra-wikipedia.sqlite"));
// ほかのプロセスが読んでいる間は、失敗させずに待つ
db.run("PRAGMA busy_timeout = 10000");
db.run("PRAGMA journal_mode = WAL");
db.run(
	"CREATE TABLE IF NOT EXISTS pages (title TEXT PRIMARY KEY, usable INTEGER, text TEXT, fetched_at INTEGER)",
);
db.run("DELETE FROM pages WHERE fetched_at < ?", [Date.now() - CACHE_MS]);
const readPage = db.query<{ usable: number; text: string | null }, [string]>(
	"SELECT usable, text FROM pages WHERE title = ?",
);
const savePage = db.query(
	"INSERT OR REPLACE INTO pages (title, usable, text, fetched_at) VALUES (?, ?, ?, ?)",
);

// 出典の記事は、本文と、曖昧さ回避ページかどうかを一度に取る
const articles = [...new Set(questions.map((q) => q.article))];
const queue = articles.filter((t) => {
	const page = readPage.get(t);
	return !page || (page.usable === 1 && page.text === null);
});
const attempts = new Map<string, number>();
while (queue.length > 0) {
	const batch = queue.splice(0, TEXT_BATCH);
	const { query: result } = await query({
		prop: "revisions|pageprops",
		ppprop: "disambiguation",
		rvprop: "content",
		rvslots: "main",
		titles: batch.join("|"),
	});
	const pages = new Map(result.pages.map((p) => [p.title, p]));
	const resolve = resolver(result);
	for (const title of batch) {
		const page = pages.get(resolve(title));
		const content = page?.revisions?.[0]?.slots.main.content;
		if (!page || page.missing) {
			savePage.run(title, 0, null, Date.now());
		} else if (content === undefined) {
			// 応答が大きすぎて本文が省かれた。残りを取り直す
			const n = (attempts.get(title) ?? 0) + 1;
			attempts.set(title, n);
			if (n > 5) throw new Error(`本文を取得できませんでした: ${title}`);
			queue.push(title);
		} else {
			const usable = page.pageprops?.disambiguation === undefined;
			savePage.run(title, usable ? 1 : 0, stripMarkup(content), Date.now());
		}
	}
	console.error(`出典の本文: 残り ${queue.length} 記事`);
	await Bun.sleep(1000);
}

// 関連の記事は、あるかどうかだけを 50 件ずつ確かめる
const titles = [
	...new Set(questions.flatMap((q) => [q.article, ...q.related])),
];
const unknown = titles.filter((t) => !readPage.get(t));
for (let i = 0; i < unknown.length; i += 50) {
	const batch = unknown.slice(i, i + 50);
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
		savePage.run(title, ok.has(resolve(title)) ? 1 : 0, null, Date.now());
	}
	console.error(`関連の記事名: ${i + batch.length}/${unknown.length}`);
	await Bun.sleep(1000);
}

for (const q of questions) {
	for (const t of [q.article, ...q.related]) {
		if (readPage.get(t)?.usable !== 1)
			problems.push(`${q.id}: 記事がない「${t}」`);
	}
}
for (const q of questions) {
	const text = readPage.get(q.article)?.text;
	// 本文が空のときは、照合の失敗として報告する
	if (text === null || text === undefined) continue;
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
