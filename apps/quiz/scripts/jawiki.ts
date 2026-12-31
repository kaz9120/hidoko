/**
 * Wikipedia 日本語版の全記事の一覧を、公式の一括配布データ（月 2 回更新）から作る。
 *
 * 記事を 1 本ずつ問い合わせる API は回数の制限が厳しく、数千本を調べるのには向かない。
 * 取ったもの（250MB ほど）は .cache/jawiki に 30 日間残す。
 */
import { existsSync, mkdirSync, renameSync, statSync } from "node:fs";
import { join } from "node:path";

const CACHE_DIR = join(import.meta.dir, "../../../.cache/jawiki");
const CACHE_MS = 30 * 24 * 60 * 60 * 1000;
const DUMP = "https://dumps.wikimedia.org/jawiki/latest/jawiki-latest-";

/** 取ったものをファイルに残し、次からはそれを読む */
export async function cached(name: string, url: string) {
	mkdirSync(CACHE_DIR, { recursive: true });
	const path = join(CACHE_DIR, name);
	if (!existsSync(path) || Date.now() - statSync(path).mtimeMs > CACHE_MS) {
		let res: Response;
		for (let attempt = 0; ; attempt++) {
			res = await fetch(url, {
				headers: { "User-Agent": "quiz-content-checker/1.0" },
			});
			if (res.status !== 429 || attempt === 5) break;
			const wait = Number(res.headers.get("retry-after")) || 2 ** attempt * 5;
			console.error(`混んでいるので ${wait} 秒待ちます`);
			await Bun.sleep(wait * 1000);
		}
		if (!res.ok)
			throw new Error(`取得できませんでした（${res.status}）: ${url}`);
		// 途中で切れたものを、取り終えたものとして残さない
		await Bun.write(`${path}.part`, res);
		renameSync(`${path}.part`, path);
	}
	return Bun.file(path);
}

/** 配布データは、1 行に 1 件ずつ並んだ SQL。当てはまる行だけを渡す */
async function eachRow(
	table: string,
	pattern: RegExp,
	use: (groups: string[]) => void,
) {
	const file = await cached(`${table}.sql.gz`, `${DUMP}${table}.sql.gz`);
	const text = file
		.stream()
		.pipeThrough(new DecompressionStream("gzip"))
		.pipeThrough(new TextDecoderStream());
	let rest = "";
	for await (const chunk of text) {
		const lines = (rest + chunk).split("\n");
		rest = lines.pop() ?? "";
		for (const line of lines) {
			const match = pattern.exec(line);
			if (match) use(match.slice(1));
		}
	}
}

const TITLE = "'((?:[^'\\\\]|\\\\.)*)'";
const plain = (s: string) => s.replace(/\\(.)/g, "$1").replaceAll("_", " ");

export interface Jawiki {
	/** 曖昧さ回避のページを除いた、記事の数 */
	size: number;
	/** 転送をたどった先の記事名。記事がないときは undefined */
	resolve: (title: string) => string | undefined;
	/** 記事の Wikidata の番号。言語が違っても、同じ題材なら同じになる */
	itemOf: (title: string) => string | undefined;
	/** Wikidata の番号から引いた記事名。日本語版にないときは undefined */
	titleOf: (item: string) => string | undefined;
}

export async function loadJawiki(): Promise<Jawiki> {
	const titles = new Map<string, string>();
	const redirectIds = new Map<string, string>();
	const disambiguations = new Set<string>();
	const itemById = new Map<string, string>();
	const target = new Map<string, string>();
	await Promise.all([
		eachRow("page", new RegExp(`^\\((\\d+),0,${TITLE},([01]),`), (g) => {
			const [id, title, redirect] = g as [string, string, string];
			(redirect === "1" ? redirectIds : titles).set(id, plain(title));
		}),
		eachRow(
			"page_props",
			/^\((\d+),'(wikibase_item|disambiguation)','([^']*)'/,
			(g) => {
				const [id, name, value] = g as [string, string, string];
				if (name === "disambiguation") disambiguations.add(id);
				else itemById.set(id, value);
			},
		),
		eachRow("redirect", new RegExp(`^\\((\\d+),0,${TITLE},`), (g) => {
			const [id, title] = g as [string, string];
			target.set(id, plain(title));
		}),
	]);

	const articles = new Set<string>();
	const items = new Map<string, string>();
	const byItem = new Map<string, string>();
	for (const [id, title] of titles) {
		if (disambiguations.has(id)) continue;
		articles.add(title);
		const item = itemById.get(id);
		if (!item) continue;
		items.set(title, item);
		byItem.set(item, title);
	}
	const redirects = new Map<string, string>();
	for (const [id, title] of redirectIds) {
		const to = target.get(id);
		if (to) redirects.set(title, to);
	}
	const resolve = (name: string) => {
		// 記事名の先頭の英字は、大文字で記録されている（eSIM は ESIM）
		const title = name.charAt(0).toUpperCase() + name.slice(1);
		const page = redirects.get(title) ?? title;
		return articles.has(page) ? page : undefined;
	};
	return {
		size: articles.size,
		resolve,
		itemOf: (title) => items.get(resolve(title) ?? ""),
		titleOf: (item) => byItem.get(item),
	};
}
