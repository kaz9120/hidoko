/**
 * 問題が Wikipedia の記事をどれだけカバーしているかを測る。
 *
 *   bun scripts/coverage.ts            割合を出す
 *   bun scripts/coverage.ts missing    重要な記事 1,000 本のうち、まだ問題のないものを並べる
 *
 * 分母は 3 つ。
 * - 重要な記事: Wikimedia の「すべての言語版にあるべき項目の一覧」の 1,000 本と、約 10,000 本の
 *   拡張版。Wikidata の番号で照らし合わせるので、記事名の表記や転送の違いに左右されない
 * - よく読まれる記事: 直近 12 か月の、月ごとの閲覧数の上位を足し合わせた 1,000 本
 * - 日本語版の全記事
 *
 * 「出典」は問題の出典にした記事。「正解まで」は、正解の語と同じ名前の記事（転送を含む）を足したもので、
 * 問題になっている記事の目安にする。「関連まで」は、さらに周辺知識として挙げた記事を足したもの。
 */
import { cached, loadJawiki } from "./jawiki";
import { readAll } from "./question-files";

const LIST =
	"https://meta.wikimedia.org/w/index.php?action=raw&title=List_of_articles_every_Wikipedia_should_have";
const SECTIONS = {
	People: "人物",
	History: "歴史",
	Geography: "地理",
	Arts: "芸術",
	"Philosophy and religion": "哲学・宗教",
	"Anthropology, psychology and everyday life": "人類学・心理・暮らし",
	"Society and social sciences": "社会",
	"Biology and health sciences": "生物・医学",
	"Physical sciences": "物理・化学・地学・天文",
	Technology: "技術",
	Mathematics: "数学",
};
const MONTHS = 12;
const POPULAR = 1000;

/** 一覧のページから Wikidata の番号を拾う。見出しに使われる番号は数えない */
async function listed(name: string, page: string) {
	const url = `${LIST}${encodeURIComponent(page)}`;
	const wikitext = await (await cached(`list-${name}.txt`, url)).text();
	return new Set(
		wikitext
			.split("\n")
			.filter((line) => /^[#*:]/.test(line))
			.flatMap((line) =>
				[...line.matchAll(/\[\[:?d:(Q\d+)/g)].map((m) => m[1] as string),
			),
	);
}

const jawiki = await loadJawiki();

async function popularArticles() {
	const total = new Map<string, number>();
	const now = new Date();
	for (let back = 1; back <= MONTHS; back++) {
		const month = new Date(
			Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - back, 1),
		)
			.toISOString()
			.slice(0, 7);
		const file = await cached(
			`views-${month}.json`,
			`https://wikimedia.org/api/rest_v1/metrics/pageviews/top/ja.wikipedia/all-access/${month.replace("-", "/")}/all-days`,
		);
		const { items } = (await file.json()) as {
			items: { articles: { article: string; views: number }[] }[];
		};
		for (const { article, views } of items[0]?.articles ?? []) {
			const title = jawiki.resolve(article.replaceAll("_", " "));
			if (title) total.set(title, (total.get(title) ?? 0) + views);
		}
	}
	total.delete("メインページ");
	return [...total]
		.sort((a, b) => b[1] - a[1])
		.slice(0, POPULAR)
		.map(([title]) => title);
}

const questions = readAll();
const sources = questions.map((q) => q.article);
const answers = questions.map((q) => q.answer);
const related = questions.flatMap((q) => q.related);
/** 数える範囲を、狭いほうから順に並べる */
const scopes = [
	sources,
	[...sources, ...answers],
	[...sources, ...answers, ...related],
];
const pages = scopes.map(
	(titles) => new Set(titles.flatMap((t) => jawiki.resolve(t) ?? [])),
);
const items = scopes.map(
	(titles) => new Set(titles.flatMap((t) => jawiki.itemOf(t) ?? [])),
);

const important = await listed("1000", "");

if (process.argv[2] === "missing") {
	const names = (list: string[]) =>
		list.map((i) => jawiki.titleOf(i) ?? `${i}（日本語版になし）`).join("、");
	const missing = [...important].filter((i) => !items[1]?.has(i));
	const untouched = missing.filter((i) => !items[2]?.has(i));
	const mentioned = missing.filter((i) => items[2]?.has(i));
	console.log(`■関連にも出てこない（${untouched.length}）`);
	console.log(names(untouched));
	console.log(`\n■関連には出てくる（${mentioned.length}）`);
	console.log(names(mentioned));
} else {
	const percent = (n: number, of: number) =>
		`${n} (${((n / of) * 100).toFixed(of > 100_000 ? 2 : 1)}%)`;
	const report = (
		name: string,
		list: Iterable<string>,
		covered: Set<string>[],
	) => {
		const target = [...list];
		const cells = covered.map((set) =>
			percent(target.filter((t) => set.has(t)).length, target.length),
		);
		console.log([name, target.length, ...cells].join("\t"));
	};

	const unmatched = [...new Set([...sources, ...related])].filter(
		(t) => !jawiki.resolve(t),
	);
	console.log(`${questions.length} 問`);
	if (unmatched.length > 0)
		console.log(
			`配布データで見つからない記事名 ${unmatched.length}: ${unmatched.join("、")}`,
		);

	console.log("\n一覧\t記事数\t出典\t正解まで\t関連まで");
	report("重要な記事", important, items);
	const sections: { name: string; list: Set<string> }[] = [];
	for (const [page, name] of Object.entries(SECTIONS))
		sections.push({ name, list: await listed(page, `/Expanded/${page}`) });
	report(
		"重要な記事（拡張版）",
		new Set(sections.flatMap((s) => [...s.list])),
		items,
	);
	for (const { name, list } of sections) report(`  ${name}`, list, items);
	report("よく読まれる記事", await popularArticles(), pages);
	console.log(
		[
			"日本語版の全記事",
			jawiki.size,
			...pages.map((set) => percent(set.size, jawiki.size)),
		].join("\t"),
	);
}
