import { ARTICLE } from "./notes/import";
import { type Store, StoreError, type Work } from "./store";
import { ENTRY } from "./talks/compile";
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

/**
 * スライドの題を変えたら、表紙に出る題もそろえる。コードに前の題がそのまま書いてあるときだけで、
 * 表紙のために書き分けてある題には触れない
 */
export async function retitle(
	store: Store,
	id: string,
	title: string,
): Promise<void> {
	const work = await store.get(id);
	if (work.kind !== "talk" || work.title === title) return;
	const file = await store.find(id, ENTRY);
	const line = `title: ${JSON.stringify(work.title)},`;
	if (!file?.body?.includes(line)) return;
	await store.write(
		id,
		ENTRY,
		// 置き換える文字の $ を、特別な意味に読ませない
		file.body.replace(line, () => `title: ${JSON.stringify(title)},`),
		file.updated_at,
	);
}
