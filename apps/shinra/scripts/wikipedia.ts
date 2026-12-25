/**
 * Wikipedia 日本語版の記事を取り、手元に残す。
 *
 * 取得した記事は .cache/shinra-wikipedia.sqlite に 30 日間残す。登録なしで使うときの回数の制限が
 * 1 分に 10 回ほどと厳しいので、依頼の間隔も同じファイルで管理し、同時に動く全プロセスで分け合う。
 */
import { Database } from "bun:sqlite";
import { mkdirSync } from "node:fs";
import { join } from "node:path";

interface Page {
	title: string;
	missing?: boolean;
	pageprops?: { disambiguation?: string };
	revisions?: { slots: { main: { content: string } } }[];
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

export interface CachedPage {
	/** 記事があり、曖昧さ回避ページでない */
	usable: number;
	/** 関連の記事として、あるかどうかだけを確かめたときは null */
	text: string | null;
}

const API = "https://ja.wikipedia.org/w/api.php";
const HEADERS = { "User-Agent": "quiz-content-checker/1.0" };
const CACHE_DIR = join(import.meta.dir, "../../../.cache");
const CACHE_MS = 30 * 24 * 60 * 60 * 1000;
const INTERVAL_MS = 7000;
/** 1 回の依頼で本文を取る記事の数 */
const TEXT_BATCH = 30;
const TITLE_BATCH = 50;

mkdirSync(CACHE_DIR, { recursive: true });
const db = new Database(join(CACHE_DIR, "shinra-wikipedia.sqlite"));
// ほかのプロセスが使っている間は、失敗させずに待つ
db.run("PRAGMA busy_timeout = 20000");
db.run("PRAGMA journal_mode = WAL");
db.run(
	"CREATE TABLE IF NOT EXISTS pages (title TEXT PRIMARY KEY, usable INTEGER, text TEXT, fetched_at INTEGER)",
);
db.run(
	"CREATE TABLE IF NOT EXISTS pace (id INTEGER PRIMARY KEY, next_at INTEGER)",
);
db.run("DELETE FROM pages WHERE fetched_at < ?", [Date.now() - CACHE_MS]);

const selectPage = db.query<CachedPage, [string]>(
	"SELECT usable, text FROM pages WHERE title = ?",
);
const savePage = db.query(
	"INSERT OR REPLACE INTO pages (title, usable, text, fetched_at) VALUES (?, ?, ?, ?)",
);

// あるかどうかだけの結果で、ほかのプロセスが取った本文を消さない
const saveExistence = db.query(
	"INSERT OR IGNORE INTO pages (title, usable, text, fetched_at) VALUES (?, ?, NULL, ?)",
);

export const readPage = (title: string) => selectPage.get(title);

export const findTitles = (word: string, limit = 30) =>
	db
		.query<{ title: string }, [string, number]>(
			"SELECT title FROM pages WHERE usable = 1 AND instr(text, ?) > 0 LIMIT ?",
		)
		.all(word, limit)
		.map((r) => r.title);

/** 照合の邪魔になる、リンクと強調と脚注の記号を外す */
const stripMarkup = (s: string) =>
	s
		.replace(/<!--[\s\S]*?-->/g, "")
		.replace(/<ref[^>]*\/>|<ref[\s\S]*?<\/ref>/g, "")
		.replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, "$1")
		.replace(/'{2,}/g, "");

const normalize = (s: string) => s.normalize("NFKC").replace(/[\s,]/g, "");

export const includesWord = (text: string, word: string) =>
	normalize(text).includes(normalize(word));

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

/** 次に依頼してよい時刻を、全プロセスで 1 つずつ予約する */
const reserve = db.transaction((delay: number) => {
	const last =
		db
			.query<{ next_at: number }, []>("SELECT next_at FROM pace WHERE id = 1")
			.get()?.next_at ?? 0;
	const at = Math.max(Date.now() + delay, last);
	db.run("INSERT OR REPLACE INTO pace (id, next_at) VALUES (1, ?)", [
		at + INTERVAL_MS,
	]);
	return at;
});

async function query(params: Record<string, string>): Promise<QueryResult> {
	const body = new URLSearchParams({
		action: "query",
		format: "json",
		formatversion: "2",
		redirects: "1",
		...params,
	});
	let delay = 0;
	for (let attempt = 0; attempt < 8; attempt++) {
		await Bun.sleep(Math.max(0, reserve.immediate(delay) - Date.now()));
		const res = await fetch(`${API}?${body}`, {
			headers: HEADERS,
			signal: AbortSignal.timeout(60_000),
		}).catch(() => undefined);
		if (res?.ok) return ((await res.json()) as { query: QueryResult }).query;
		delay = (Number(res?.headers.get("retry-after")) || 2 ** attempt) * 1000;
		console.error(`${res?.status ?? "応答なし"}: ${delay / 1000} 秒待ちます`);
	}
	throw new Error("Wikipedia から取得できませんでした");
}

/** 本文がまだない記事を取る */
export async function fetchTexts(titles: string[]) {
	const queue = [...new Set(titles)].filter((t) => {
		const page = readPage(t);
		return !page || (page.usable === 1 && page.text === null);
	});
	const attempts = new Map<string, number>();
	while (queue.length > 0) {
		const batch = queue.splice(0, TEXT_BATCH);
		const result = await query({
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
		if (queue.length > 0) console.error(`本文: 残り ${queue.length} 記事`);
	}
}

/** 記事があるかどうかだけを確かめる */
export async function fetchExistence(titles: string[]) {
	const unknown = [...new Set(titles)].filter((t) => !readPage(t));
	for (let i = 0; i < unknown.length; i += TITLE_BATCH) {
		const batch = unknown.slice(i, i + TITLE_BATCH);
		const result = await query({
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
			saveExistence.run(title, ok.has(resolve(title)) ? 1 : 0, Date.now());
		}
		console.error(`記事名: ${i + batch.length}/${unknown.length}`);
	}
}

interface Sourced {
	article: string;
	evidence: string;
	related: string[];
}

/** 出典と関連の記事があり、出典の本文に根拠の語句があるかを調べる。問題があればその説明を返す */
export async function checkSources<T extends Sourced>(items: T[]) {
	await fetchTexts(items.map((q) => q.article));
	await fetchExistence(items.flatMap((q) => q.related));
	return items.map((q) => {
		const problems = [q.article, ...q.related]
			.filter((t) => readPage(t)?.usable !== 1)
			.map((t) => `記事がない「${t}」`);
		const page = readPage(q.article);
		// 本文が空のときも、語句がないものとして報告する
		if (page?.usable === 1 && !includesWord(page.text ?? "", q.evidence))
			problems.push(`「${q.article}」に「${q.evidence}」がない`);
		return { item: q, problems };
	});
}
