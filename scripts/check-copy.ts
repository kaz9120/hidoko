/**
 * 画面やメールの文言が、`app/copy.ts` の外に書かれていないかを調べる。
 *
 * 文言は人が一覧で見て直せるように、アプリごとに 1 つの `app/copy.ts` にまとめる。
 * `app/copy.ts` のあるアプリだけを対象にする。
 *
 * 使い方: bun scripts/check-copy.ts
 */
import { readFileSync } from "node:fs";
import { join, relative } from "node:path";
import ts from "typescript";

const root = join(import.meta.dir, "..");
const JAPANESE = /[\p{sc=Hira}\p{sc=Kana}\p{sc=Han}]/u;

// 長い文章そのものがページの中身なので、画面のファイルに書く。
const PROSE = /\/(privacy|terms)\.tsx$/;
const SKIP = /\.(test|stories)\.tsx?$|\/test\/|\/copy\.ts$/;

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

for (const copyPath of new Bun.Glob("apps/*/app/copy.ts").scanSync(root)) {
	const app = join(root, copyPath, "../..");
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
					`${relative(root, file)}:${at.line + 1} app/copy.ts に移す: ${node.text.trim()}`,
				);
				failed = true;
			}
			ts.forEachChild(node, visit);
		};
		visit(source);
	}
}

if (failed) process.exit(1);
