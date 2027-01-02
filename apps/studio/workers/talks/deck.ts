// 作品のコードと画像の取り出しと、その URL。

import type { Env } from "../types";
import { type DeckFile, reachable } from "./compile";

/** 閉じ込めて配るもの（deck-site.ts）の根 */
export const deckRoot = (env: Env) => `${env.PUBLIC_ORIGIN}/_deck`;

export const assetUrl = (env: Env) => (key: string) =>
	`${deckRoot(env)}/a/${key.replace(/^a\//, "")}`;

/** 書きかけのスライドの中身。画面に埋め込むのと、撮影に使う */
export const draftUrl = (env: Env, previewKey: string) =>
	`${deckRoot(env)}/p/${previewKey}/`;

/** 共有したスライドの中身。共有ページに埋め込むのと、外に渡す画像と PDF の撮影に使う */
export const sharedDeckUrl = (env: Env, shareId: string) =>
	`${deckRoot(env)}/s/${shareId}/`;

/** 書きかけのスライドを再生するページ（play.ts） */
export const playUrl = (env: Env, previewKey: string) =>
	`${env.PUBLIC_ORIGIN}/p/${previewKey}/`;

export async function deckFiles(env: Env, workId: string): Promise<DeckFile[]> {
	const { results } = await env.DB.prepare(
		// 変えたあとの js があるものは、元の文字を読まない
		`SELECT path, CASE WHEN js IS NULL THEN body END AS body, asset, js, error FROM files
		WHERE work_id = ? ORDER BY path`,
	)
		.bind(workId)
		.all<DeckFile>();
	return results;
}

/** 共有するもの。置いてあるだけのファイルは外に出さない */
export const sharedFiles = async (env: Env, workId: string) =>
	reachable(await deckFiles(env, workId));
