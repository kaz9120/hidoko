// 作品の画面（app/components/deck.tsx）のキー。スライドの枠の中を選んでいても同じに動くように、
// 枠の中と外の両方が読む。

export type Shortcut =
	/** 1 つ進む、戻る。再生と同じ動きで見せる */
	| "next"
	| "previous"
	/** スライドごとに移る。動きは見せない */
	| "nextSlide"
	| "previousSlide"
	| "first"
	| "last"
	| "overview"
	| "play"
	| "presenter"
	| "search"
	| "close";

const KEYS: Record<string, Shortcut> = {
	ArrowRight: "next",
	" ": "next",
	Enter: "next",
	ArrowLeft: "previous",
	Backspace: "previous",
	ArrowDown: "nextSlide",
	PageDown: "nextSlide",
	ArrowUp: "previousSlide",
	PageUp: "previousSlide",
	Home: "first",
	End: "last",
	o: "overview",
	g: "overview",
	f: "play",
	p: "presenter",
	Escape: "close",
};
const WITH_COMMAND: Record<string, Shortcut> = {
	Enter: "play",
	k: "search",
};

/** 押されたキーの意味。文字の入力や、ボタンを押すキーなら null */
export function shortcutOf(e: KeyboardEvent): Shortcut | null {
	if (e.defaultPrevented || e.isComposing || e.altKey) return null;
	if (e.metaKey || e.ctrlKey) return WITH_COMMAND[e.key] ?? null;
	const target = e.target instanceof Element ? e.target : null;
	if (
		target?.closest(
			"input, textarea, select, [contenteditable], [role=menu], [role=dialog], [role=alertdialog]",
		)
	) {
		return null;
	}
	const presses = e.key === "Enter" || e.key === " ";
	if (presses && target?.closest("a[href], button")) return null;
	return KEYS[e.key] ?? null;
}
