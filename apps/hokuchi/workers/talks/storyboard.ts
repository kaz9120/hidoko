// 絵コンテ（storyboard.md）の読み取り。書き方は reference.txt にある。

const SCENE = /^###\s+([a-z0-9][a-z0-9-]*)\s+[—–-]+\s+(.+)$/;
const STATE = /^(\d+)\.\s+(.*)$/;
const NOTE = /^\s*>\s?(.*)$/;
// 前の書き方で状態に付けていた印。画面には出さない
const ROLE = /〔[^〕]+〕/g;

/** 公開したスライドにも入る。「聴衆: 」のような覚え書きの行は、読み取らない */
export interface Storyboard {
	title: string;
	chapters: { name: string }[];
	scenes: {
		id: string;
		title: string;
		chapter: string | null;
		states: { screen: string }[];
		/** 状態ごとの、話すこと */
		notes: string[];
	}[];
}

export function parseStoryboard(md: string): Storyboard {
	const board: Storyboard = { title: "", chapters: [], scenes: [] };
	let chapter: Storyboard["chapters"][number] | null = null;
	let scene: Storyboard["scenes"][number] | null = null;
	for (const raw of md.split("\n")) {
		const line = raw.trimEnd();
		let m = line.match(/^#\s+(.+)$/);
		if (m?.[1]) {
			board.title = m[1];
			continue;
		}
		m = line.match(/^##\s+(.+)$/);
		if (m?.[1]) {
			chapter = { name: m[1] };
			board.chapters.push(chapter);
			scene = null;
			continue;
		}
		m = line.match(SCENE);
		if (m?.[1] && m[2]) {
			scene = {
				id: m[1],
				title: m[2].trim(),
				chapter: chapter?.name ?? null,
				states: [],
				notes: [],
			};
			board.scenes.push(scene);
			continue;
		}
		m = line.match(STATE);
		if (scene && m) {
			scene.states.push({ screen: (m[2] ?? "").replace(ROLE, "").trim() });
			scene.notes.push("");
			continue;
		}
		m = line.match(NOTE);
		if (scene && scene.states.length > 0 && m) {
			const last = scene.notes.length - 1;
			scene.notes[last] = `${scene.notes[last]}\n${m[1] ?? ""}`.trim();
		}
	}
	return board;
}

/** 絵コンテとシーンの食い違い */
export function compareBoard(
	board: Storyboard,
	scenes: { id: string; steps: number }[],
): string[] {
	const problems: string[] = [];
	const ids = scenes.map((s) => s.id);
	const boardIds = board.scenes.map((s) => s.id);
	for (const id of boardIds) {
		if (!ids.includes(id)) {
			problems.push(`${id}: in the storyboard, but there is no scene.`);
		}
	}
	for (const scene of scenes) {
		const planned = board.scenes.find((s) => s.id === scene.id);
		if (!planned) {
			problems.push(`${scene.id}: a scene exists, but not in the storyboard.`);
			continue;
		}
		if (planned.states.length !== scene.steps) {
			problems.push(
				`${scene.id}: the storyboard has ${planned.states.length} states, but the scene has ${scene.steps}.`,
			);
		}
		const empty = planned.notes.flatMap((n, i) => (n ? [] : [i + 1]));
		if (empty.length > 0) {
			problems.push(`${scene.id}: no speaker notes for ${empty.join(", ")}.`);
		}
	}
	const both = ids.filter((id) => boardIds.includes(id));
	const planned = boardIds.filter((id) => ids.includes(id));
	if (both.join() !== planned.join()) {
		problems.push(
			`The scenes are in a different order from the storyboard: ${both.join(" → ")}`,
		);
	}
	return problems;
}
