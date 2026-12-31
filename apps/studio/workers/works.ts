import { ARTICLE } from "./notes/import";
import type { Store, Work } from "./store";
import { starterFiles } from "./talks/starter";

/** 作品を作り、はじめのファイルを置く */
export async function createWork(
	store: Store,
	kind: "article" | "talk",
	title: string,
): Promise<Work> {
	const work = await store.create(kind, title);
	const files = kind === "talk" ? starterFiles(title) : { [ARTICLE]: "" };
	for (const [path, body] of Object.entries(files)) {
		await store.write(work.id, path, body);
	}
	return work;
}
