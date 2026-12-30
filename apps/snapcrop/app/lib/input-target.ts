/**
 * キー操作の相手が入力欄かどうか。入力欄にいる間は、ショートカットでキーを奪わない。
 * `<select>` も上下キーと Enter で操作するので含める。
 */
export function isInputTarget(target: EventTarget | null): boolean {
	if (!(target instanceof HTMLElement)) return false;
	return (
		target.tagName === "INPUT" ||
		target.tagName === "TEXTAREA" ||
		target.tagName === "SELECT" ||
		target.isContentEditable
	);
}
