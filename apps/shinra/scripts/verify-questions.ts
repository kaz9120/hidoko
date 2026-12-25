/**
 * 公開している問題データをすべて調べる。
 *
 * - id が、ジャンルの中で 001 から順に並んでいること（成績の保存に使うので、途中を抜かない）
 * - 選択肢が 4 つそろい、重複がないこと
 * - 画像のある問題は、画像のファイルと、作者とライセンスの表示がそろっていること
 * - 出典と関連の記事が Wikipedia 日本語版にあり、出典の本文に根拠の語句があること
 *
 * 使い方: bun --filter shinra verify:questions
 */
import { existsSync } from "node:fs";
import { join } from "node:path";
import { IMAGE_DIR, readGenre, storedGenres } from "./question-files";
import { checkSources } from "./wikipedia";

const problems: string[] = [];
const questions = storedGenres().flatMap((genre) => {
	const list = readGenre(genre);
	list.forEach((q, i) => {
		const expected = `${genre}-${String(i + 1).padStart(3, "0")}`;
		if (q.id !== expected) problems.push(`${q.id}: 正しい id は ${expected}`);
	});
	return list;
});

for (const q of questions) {
	if (
		q.distractors.length !== 3 ||
		new Set([q.answer, ...q.distractors]).size !== 4
	)
		problems.push(`${q.id}: 選択肢が 4 つそろっていない`);
	if (q.image) {
		if (!existsSync(join(IMAGE_DIR, `${q.id}.webp`)))
			problems.push(`${q.id}: 画像がない`);
		if (!q.image.author || !q.image.license)
			problems.push(`${q.id}: 画像の作者かライセンスがない`);
	}
}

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
