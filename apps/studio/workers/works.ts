import { ARTICLE } from "./notes/import";
import { type Store, StoreError, type Work } from "./store";
import { starterFiles } from "./talks/starter";
import { defaultThemeId, writeTheme } from "./themes";

/** 作品を作り、はじめのファイルを置く */
export async function createWork(
	store: Store,
	kind: "article" | "talk" | "theme",
	title: string,
	themeId?: string,
): Promise<Work> {
	const theme =
		kind === "talk" ? (themeId ?? (await defaultThemeId(store))) : null;
	// 使えないテーマなら、作品を作る前に断る
	if (theme !== null && (await store.get(theme)).kind !== "theme") {
		throw new StoreError("invalid", "theme_id must be the id of a theme.");
	}
	const work = await store.create(kind, title);
	if (kind === "theme") await writeTheme(store, work.id);
	else {
		const files = kind === "talk" ? starterFiles(title) : { [ARTICLE]: "" };
		for (const [path, body] of Object.entries(files)) {
			await store.write(work.id, path, body);
		}
	}
	return theme ? store.update(work.id, { theme_id: theme }) : work;
}
