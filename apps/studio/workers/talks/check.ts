import type { Store } from "../store";
import type { Env } from "../types";
import { DeckError, withShots } from "./capture";
import { STORYBOARD, sourceProblems } from "./compile";
import { deckFiles } from "./release";
import { compareBoard, parseStoryboard } from "./storyboard";

export const previewUrl = (env: Env, previewKey: string) =>
	`${env.SLIDES_ORIGIN}/p/${previewKey}/`;

/** スライドの検査。ブラウザで開く前に分かる間違いがあれば、そこで返す */
export async function checkTalk(
	env: Env,
	store: Store,
	work: { id: string; preview_key: string },
) {
	const files = await deckFiles(env, work.id);
	const problems = sourceProblems(files);
	if (problems.length > 0) return { ok: false, problems };
	await store.countCheck();
	try {
		return await withShots(
			env,
			previewUrl(env, work.preview_key),
			async (shots) => {
				const layout = await shots.issues();
				const board = files.find((f) => f.path === STORYBOARD);
				const storyboard = board
					? compareBoard(parseStoryboard(board.body ?? ""), shots.talk.scenes)
					: ["storyboard.md is missing."];
				return {
					ok: shots.errors.length + layout.length + storyboard.length === 0,
					states: shots.talk.scenes.reduce((n, s) => n + s.steps, 0),
					runtimeErrors: shots.errors,
					layout: layout.map((i) => `${i.frame} ${i.kind}: ${i.text}`),
					storyboard,
				};
			},
		);
	} catch (err) {
		if (err instanceof DeckError) return { ok: false, problems: [err.message] };
		throw err;
	}
}
