import type { Store, Work } from "../store";
import { missingVariables } from "../themes";
import type { Env } from "../types";
import { DeckError, withShots } from "./capture";
import { type DeckFile, STORYBOARD, sourceProblems } from "./compile";
import { deckFiles, draftUrl } from "./deck";
import { THEME_ROOT } from "./resolve";
import { compareBoard, parseStoryboard, talkSeconds } from "./storyboard";

/** 開く前に分かる間違い。テーマのときは、テーマの中でのパスで返す */
export const deckProblems = (files: DeckFile[], { kind }: Pick<Work, "kind">) =>
	sourceProblems(files).map((problem) =>
		kind === "theme" ? problem.replaceAll(THEME_ROOT, "") : problem,
	);

/** スライドと、見本に当てたテーマの検査。ブラウザで開く前に分かる間違いがあれば、そこで返す */
export async function checkTalk(env: Env, store: Store, work: Work) {
	const isTheme = work.kind === "theme";
	const files = await deckFiles(env, work.id);
	const problems = deckProblems(files, work);
	const missing = isTheme ? missingVariables(files) : [];
	if (missing.length > 0) {
		problems.push(
			`Define these in the CSS, under .stage: ${missing.join(" ")}`,
		);
	}
	if (problems.length > 0) return { ok: false, problems };
	await store.countCheck(work.id);
	try {
		return await withShots(env, await draftUrl(env, work), async (shots) => {
			const layout = await shots.issues();
			const states = shots.talk.scenes.reduce((n, s) => n + s.steps, 0);
			const seen = {
				states,
				runtimeErrors: shots.errors,
				layout: layout.map((i) => `${i.frame} ${i.kind}: ${i.text}`),
			};
			const found = shots.errors.length + layout.length;
			if (isTheme) return { ok: found === 0, ...seen };
			const file = files.find((f) => f.path === STORYBOARD);
			const board = file && parseStoryboard(file.body ?? "");
			const storyboard = board
				? compareBoard(board, shots.talk.scenes)
				: ["storyboard.md is missing."];
			const notes = board?.scenes.flatMap((s) => s.notes) ?? [];
			const seconds = notes.reduce((n, note) => n + talkSeconds(note), 0);
			return {
				ok: found + storyboard.length === 0,
				...seen,
				storyboard,
				minutes: {
					notes: Math.round(seconds / 6) / 10,
					planned: board?.minutes ?? null,
				},
			};
		});
	} catch (err) {
		if (err instanceof DeckError) return { ok: false, problems: [err.message] };
		throw err;
	}
}
