// 絵コンテ（storyboard.md）の読み取り。書き方は reference.txt にある。

const SCENE = /^###\s+([a-z0-9][a-z0-9-]*)\s+[—–-]+\s+(.+)$/;
const STATE = /^(\d+)\.\s+(.*)$/;
const NOTE = /^\s*>\s?(.*)$/;
// 前の書き方で状態に付けていた印。画面には出さない
const ROLE = /〔[^〕]+〕/g;

const MINUTES = /^(?:持ち時間|time)\s*[:：]\s*(\d+)/i;

/** 絵コンテの 1 行。state は「シーン/状態」で、状態は 0 から数える */
export type BoardLine =
	| { kind: "title" | "chapter"; text: string }
	| { kind: "scene"; id: string; text: string }
	| { kind: "state"; state: string; text: string }
	| { kind: "note"; state: string; text: string }
	/** 「聴衆: 」のような覚え書き。公開したスライドには入れない */
	| { kind: "other"; text: string };

export function boardLines(md: string): BoardLine[] {
	let scene: string | null = null;
	let step = -1;
	return md.split("\n").map((raw): BoardLine => {
		const line = raw.trimEnd();
		let m = line.match(/^#\s+(.+)$/);
		if (m?.[1]) return { kind: "title", text: m[1] };
		m = line.match(/^##\s+(.+)$/);
		if (m?.[1]) {
			scene = null;
			return { kind: "chapter", text: m[1] };
		}
		m = line.match(SCENE);
		if (m?.[1] && m[2]) {
			scene = m[1];
			step = -1;
			return { kind: "scene", id: scene, text: m[2].trim() };
		}
		m = line.match(STATE);
		if (scene && m) {
			step++;
			const text = (m[2] ?? "").replace(ROLE, "").trim();
			return { kind: "state", state: `${scene}/${step}`, text };
		}
		m = line.match(NOTE);
		if (scene && step >= 0 && m) {
			return { kind: "note", state: `${scene}/${step}`, text: m[1] ?? "" };
		}
		return { kind: "other", text: line };
	});
}

/** 公開したスライドにも入る。覚え書きの行は、持ち時間のほかは入れない */
export interface Storyboard {
	title: string;
	/** 持ち時間（分）。発表者ビューが、進み具合の目安を出すのに使う */
	minutes: number | null;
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
	const board: Storyboard = {
		title: "",
		minutes: null,
		chapters: [],
		scenes: [],
	};
	for (const line of boardLines(md)) {
		const scene = board.scenes.at(-1);
		if (line.kind === "title") board.title = line.text;
		else if (line.kind === "chapter") board.chapters.push({ name: line.text });
		else if (line.kind === "scene") {
			board.scenes.push({
				id: line.id,
				title: line.text,
				chapter: board.chapters.at(-1)?.name ?? null,
				states: [],
				notes: [],
			});
		} else if (line.kind === "state") {
			scene?.states.push({ screen: line.text });
			scene?.notes.push("");
		} else if (line.kind === "note" && scene) {
			const last = scene.notes.length - 1;
			scene.notes[last] += `\n${line.text}`;
		} else if (line.kind === "other") {
			const minutes = Number(line.text.match(MINUTES)?.[1]);
			if (minutes > 0) board.minutes ??= minutes;
		}
	}
	for (const scene of board.scenes) {
		scene.notes = scene.notes.map((note) => note.trim());
	}
	return board;
}

/** その状態の、話すこと。状態がなければ null */
export function noteOf(md: string, state: string): string | null {
	const lines = boardLines(md).filter((l) => "state" in l && l.state === state);
	return lines.length === 0
		? null
		: lines
				.flatMap((l) => (l.kind === "note" ? [l.text] : []))
				.join("\n")
				.trim();
}

/** 話すことだけを書き換える。ほかの行には触れない。状態がなければ null */
export function withNote(
	md: string,
	state: string,
	note: string,
): string | null {
	const lines = boardLines(md);
	const at = lines.findIndex((l) => l.kind === "state" && l.state === state);
	if (at < 0) return null;
	const text = note.trim();
	const added = text ? text.split("\n").map((l) => `   > ${l}`.trimEnd()) : [];
	return md
		.split("\n")
		.flatMap((raw, i) => {
			const line = lines[i];
			if (i === at) return [raw, ...added];
			return line?.kind === "note" && line.state === state ? [] : [raw];
		})
		.join("\n");
}

/**
 * 話すのにかかる秒数の目安。日本語は 1 分に 350 字、英語は 1 分に 130 語。
 * 間の取り方や実演は数えないので、長さの見当をつけるためだけに使う
 */
export function talkSeconds(note: string): number {
	const words = note.match(/[A-Za-z][A-Za-z'’-]*/g) ?? [];
	// 英数字の混ざった日本語では、単語も 1 つずつ読む
	const rest = note.replace(/[A-Za-z][A-Za-z'’-]*|[\s\p{P}\p{S}]/gu, "");
	return (rest.length / 350 + words.length / 130) * 60;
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
