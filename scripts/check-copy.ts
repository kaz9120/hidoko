/**
 * 画面やメールの文言が、`app/copy/` の外に書かれていないかと、英語（en.ts）と日本語
 * （ja.ts）で差し込みの名前がそろっているかを調べる。項目の過不足は型検査が見る。
 *
 * `app/copy/ja.ts` のあるアプリだけを対象にする。
 *
 * 使い方: bun scripts/check-copy.ts
 */
import { readFileSync } from "node:fs";
import { join, relative } from "node:path";
import ts from "typescript";

const root = join(import.meta.dir, "..");
const JAPANESE = /[\p{sc=Hira}\p{sc=Kana}\p{sc=Han}]/u;

// 長い文章そのものがページの中身なので、画面のファイルに書く。個人サイトに載せる記事や
// 登壇の題名と一言も、中身なので app/data に書く。
const PROSE =
	/\/homepage\/app\/data\/|\/(about|privacy|terms|legal-page|(privacy|terms)-content)\.tsx$/;
// og-templates は、カバー画像に描く字と、字の種類の表を持つ。
// notes/lint は、日本語の文章の癖を探す言葉と、AI に返す直し方を持つ。
// quiz の lib/contrast は、問題の解説を読み分けるための助詞を持つ。
const SKIP =
	/\.(test|stories)\.tsx?$|\/test\/|\/app\/copy\/|\/lib\/og-templates\/|\/notes\/lint\.ts$|\/quiz\/app\/lib\/contrast\.ts$/;

/** 開発者だけが見る、ログと例外の文か */
function isForDevelopers(node: ts.Node): boolean {
	for (let n = node.parent; n; n = n.parent) {
		if (ts.isNewExpression(n) && n.expression.getText() === "Error")
			return true;
		if (ts.isCallExpression(n)) {
			return n.expression.getText().startsWith("console.");
		}
		if (ts.isStatement(n)) return false;
	}
	return false;
}

let failed = false;

/** 文言を `errors.default` のような名前から引ける形に広げる */
function flatten(copy: object, prefix = ""): [string, string][] {
	return Object.entries(copy).flatMap(([key, value]) =>
		typeof value === "string"
			? [[prefix + key, value] as [string, string]]
			: flatten(value, `${prefix}${key}.`),
	);
}

const slots = (text = "") =>
	[...new Set(text.match(/\{\w+\}/g))].sort().join(" ");

for (const copyPath of new Bun.Glob("apps/*/app/copy/ja.ts").scanSync(root)) {
	const app = join(root, copyPath, "../../..");
	const { ja } = await import(join(root, copyPath));
	const { en } = await import(join(app, "app/copy/en.ts"));
	const japanese = new Map(flatten(ja));
	for (const [key, text] of flatten(en)) {
		if (slots(text) === slots(japanese.get(key))) continue;
		console.error(
			`${relative(root, app)}/app/copy: ${key} の差し込みが、en.ts は「${slots(text)}」、ja.ts は「${slots(japanese.get(key))}」`,
		);
		failed = true;
	}
	for (const path of new Bun.Glob("{app,workers}/**/*.{ts,tsx}").scanSync(
		app,
	)) {
		const file = join(app, path);
		if (SKIP.test(file) || PROSE.test(file)) continue;
		const source = ts.createSourceFile(
			file,
			readFileSync(file, "utf8"),
			ts.ScriptTarget.Latest,
			true,
		);
		const visit = (node: ts.Node) => {
			if (
				(ts.isStringLiteralLike(node) ||
					ts.isTemplateLiteralToken(node) ||
					ts.isJsxText(node)) &&
				JAPANESE.test(node.text) &&
				!isForDevelopers(node)
			) {
				const at = source.getLineAndCharacterOfPosition(node.getStart(source));
				console.error(
					`${relative(root, file)}:${at.line + 1} app/copy に移す: ${node.text.trim()}`,
				);
				failed = true;
			}
			ts.forEachChild(node, visit);
		};
		visit(source);
	}
}

if (failed) process.exit(1);
