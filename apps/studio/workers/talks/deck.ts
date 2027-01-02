// 作品のコードと画像の取り出し。

import type { Env } from "../types";
import type { DeckFile } from "./compile";

export const assetUrl = (env: Env) => (key: string) =>
	`${env.STAGE_ORIGIN}/_a/${key.replace(/^a\//, "")}`;

export const previewUrl = (env: Env, previewKey: string) =>
	`${env.STAGE_ORIGIN}/p/${previewKey}/`;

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
