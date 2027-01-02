// 作品のコードと画像の取り出しと、その URL。

import type { Work } from "../store";
import { type Lang, sampleFiles } from "../themes/sample";
import type { Env } from "../types";
import { type DeckFile, reachable } from "./compile";
import { THEME_ENTRY, THEME_ROOT } from "./resolve";
import { ticket } from "./ticket";

/** 閉じ込めて配るもの（deck-site.ts）の根 */
export const deckRoot = (env: Env) => `${env.PUBLIC_ORIGIN}/_deck`;

export const assetUrl = (env: Env) => (key: string) =>
	`${deckRoot(env)}/a/${key.replace(/^a\//, "")}`;

/** 書きかけのスライドの中身。画面に埋め込むのと、撮影に使う。しばらくすると使えなくなる */
export const draftUrl = async (
	env: Env,
	work: Pick<Work, "id" | "preview_key">,
) => `${deckRoot(env)}/p/${await ticket(work)}/`;

/** 共有したスライドの中身。共有ページに埋め込むのと、外に渡す画像と PDF の撮影に使う */
export const sharedDeckUrl = (env: Env, shareId: string) =>
	`${deckRoot(env)}/s/${shareId}/`;

/** 書きかけのスライドを再生するページ（play.ts） */
export const playUrl = (env: Env, previewKey: string) =>
	`${env.PUBLIC_ORIGIN}/p/${previewKey}/`;

/** 動かすのに要るファイル。スライドなら選んだテーマを、テーマなら見本のトークを足す */
export async function deckFiles(
	env: Env,
	workId: string,
	lang: Lang = "ja",
): Promise<DeckFile[]> {
	const [work, { results }] = await Promise.all([
		env.DB.prepare("SELECT kind, title, theme_id FROM works WHERE id = ?")
			.bind(workId)
			.first<Pick<Work, "kind" | "title" | "theme_id">>(),
		env.DB.prepare(
			// 変えたあとの js があるものは、元の文字を読まない
			`SELECT work_id, path, CASE WHEN js IS NULL THEN body END AS body, asset, js, error FROM files
			WHERE work_id = ?1 OR work_id = (SELECT theme_id FROM works WHERE id = ?1) ORDER BY path`,
		)
			.bind(workId)
			.all<DeckFile & { work_id: string }>(),
	]);
	const isTheme = work?.kind === "theme";
	const files = [
		...(isTheme ? sampleFiles(work.title, lang) : []),
		...results.map(({ work_id, ...file }) =>
			isTheme || work_id !== workId
				? { ...file, path: THEME_ROOT + file.path }
				: file,
		),
	];
	// 入口のないテーマは、置いてあるほかのファイルからは気づけないので、ここで間違いにする
	if (
		(isTheme || work?.theme_id) &&
		!files.some((f) => f.path === THEME_ENTRY)
	) {
		files.push({
			path: THEME_ENTRY,
			body: null,
			asset: null,
			js: null,
			error: "This file is missing. It must export default defineTheme({...}).",
		});
	}
	return files;
}

/** 共有するもの。置いてあるだけのファイルは外に出さない */
export const sharedFiles = async (env: Env, workId: string, lang?: Lang) =>
	reachable(await deckFiles(env, workId, lang));
