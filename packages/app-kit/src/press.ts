import { type MouseEvent, type PointerEvent, useRef } from "react";

const isPlain = (e: MouseEvent) =>
	e.button === 0 && !(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey);

/**
 * 画面を切り替えるリンクを、マウスではボタンを離す前に動かす。押した瞬間に切り替わって見える。
 * 指では、スクロールや端末の操作と見分けられないので、離したときのままにする。
 */
export function useInstantPress(go: () => void) {
	const pressed = useRef(false);
	return {
		onPointerDown: (e: PointerEvent) => {
			pressed.current = e.pointerType === "mouse" && isPlain(e);
			if (pressed.current) go();
		},
		onClick: (e: MouseEvent) => {
			// 押したときに動かしてある。キーボードで押したとき（detail が 0）は、ここで初めて動く
			if (pressed.current && e.detail > 0) e.preventDefault();
			pressed.current = false;
		},
	};
}
