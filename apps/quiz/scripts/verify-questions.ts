/**
 * 公開している問題データをすべて調べる。
 *
 * - id が、ジャンルの中で 001 から順に並んでいること（成績の保存に使うので、途中を抜かない）
 * - 選択肢が 4 つそろい、重複がないこと
 * - 画像のある問題は、画像のファイルと、作者とライセンスの表示がそろっていること
 * - 出典と関連の記事が Wikipedia 日本語版にあり、出典の本文に根拠の語句があること
 *
 * 使い方: bun --filter quiz verify:questions
 */
import { findProblems, readAll, storedGenres } from "./question-files";
import { checkSources } from "./wikipedia";

const problems = storedGenres().flatMap(findProblems);
const questions = readAll();

for (const { item, problems: found } of await checkSources(questions))
	problems.push(...found.map((p) => `${item.id}: ${p}`));

if (problems.length > 0) {
	console.error(problems.join("\n"));
	console.error(`\n${problems.length} 件の問題があります。`);
	process.exit(1);
}
const articles = new Set(questions.map((q) => q.article));
const related = new Set(questions.flatMap((q) => [q.article, ...q.related]));
console.log(
	`${questions.length} 問を照合しました（出典 ${articles.size} 記事、関連を含め ${related.size} 記事）。`,
);
