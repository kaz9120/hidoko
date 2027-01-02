// テーマの置き場。テーマは作品の 1 種類なので、ファイル、版、画像、共有は作品と同じものを使う。
// ほかの人のテーマは、リンクから自分のところへ写して使う。

import { type Store, StoreError, type Work } from "../store";
import { type DeckFile, reachable, sourceProblems } from "../talks/compile";
import { sharedFiles } from "../talks/deck";
import { THEME_ROOT } from "../talks/resolve";
import { shareById } from "../talks/share";
import type { Env } from "../types";
import { TAKIBI } from "./takibi";

export async function writeTheme(store: Store, id: string): Promise<void> {
	for (const [path, body] of Object.entries(TAKIBI.files)) {
		await store.write(id, path, body);
	}
}

/** 持っているテーマ。足した順。1 つもなければ、はじめのテーマを置く */
export async function themesOf(store: Store): Promise<Work[]> {
	const list = async () =>
		(await store.list({ kind: "theme" })).sort(
			(a, b) => a.created_at - b.created_at,
		);
	const themes = await list();
	if (themes.length > 0) return themes;
	const first = await store.createFirstTheme(TAKIBI.title);
	if (first) {
		try {
			await writeTheme(store, first.id);
		} catch (err) {
			// 書きかけが残ると、次からはそれを使ってしまう
			await store.remove(first.id);
			throw err;
		}
	}
	return list();
}

/** 新しいスライドに付けるテーマ。前のスライドと同じものにする */
export const defaultThemeId = async (store: Store) =>
	(await store.lastThemeId()) ?? (await themesOf(store))[0]?.id ?? null;

/** 共有しているテーマ。リンクが違うか、止められていれば断る */
export async function sharedTheme(env: Env, shareId: string) {
	const share = await shareById(env, shareId);
	const work =
		share &&
		(await env.DB.prepare(
			"SELECT id, user_id, title, updated_at FROM works WHERE id = ? AND kind = 'theme'",
		)
			.bind(share.work_id)
			.first<
				Pick<Work, "id" | "title" | "updated_at"> & { user_id: string }
			>());
	if (!work) {
		throw new StoreError(
			"not_found",
			"This link is not a theme, or its owner stopped sharing it.",
		);
	}
	return work;
}

/** リンクのテーマを自分のものに足す。もう足してあれば、いまの中身に新しくする */
export async function addTheme(
	env: Env,
	store: Store,
	shareId: string,
): Promise<Work> {
	const from = await sharedTheme(env, shareId);
	if (from.user_id === store.userId) return store.get(from.id);
	// 共有で見えているものだけを写す。置いてあるだけのファイルは渡さない
	const files = await sharedFiles(env, from.id);
	if (sourceProblems(files).length > 0) {
		throw new StoreError(
			"conflict",
			"The owner is changing this theme right now. Try again later.",
		);
	}
	return store.adopt(
		from,
		shareId,
		files.flatMap(({ path }) =>
			path.startsWith(THEME_ROOT) ? [path.slice(THEME_ROOT.length)] : [],
		),
	);
}

const VARIABLES = [
	"stage-bg",
	...["fg", "fg-sub", "muted"],
	...["accent", "accent-strong", "accent-bg", "accent-faint"],
	...["surface", "line", "label-bg"],
	"font",
];

/** テーマが読み込んでいる CSS にない変数。スライドはどれを使うか分からないので、全部そろえてもらう */
export function missingVariables(files: DeckFile[]) {
	const all = reachable(files)
		.filter((f) => f.path.startsWith(THEME_ROOT) && f.path.endsWith(".css"))
		.map((f) => f.body ?? "")
		.join("\n")
		.replace(/\/\*[\s\S]*?\*\//g, "");
	return VARIABLES.filter((v) => !new RegExp(`--${v}\\s*:`).test(all)).map(
		(v) => `--${v}`,
	);
}
