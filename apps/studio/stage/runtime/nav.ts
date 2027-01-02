// 再生位置。URL のハッシュ (#/<scene-id>/<step>) に持ち、枠の中では外の画面とも合わせる
import { useCallback, useEffect, useRef, useState } from "react";
import { CONFIG } from "./config";
import { embedded, onCommand, tellPage } from "./page";
import type { TalkDef } from "./types";

export type Pos = {
	scene: number;
	step: number;
	dir: 1 | -1;
	/** 枠の外に頼まれて移った */
	led?: boolean;
	/** 動きを見せずに移った */
	cut?: boolean;
};

/** 開いたときの位置。共有した画面ではページの番号、作る人の画面では # から読む */
function initial(talk: TalkDef): Pos {
	if (CONFIG.page) {
		let left = CONFIG.page - 1;
		for (const [i, s] of talk.scenes.entries()) {
			if (left < s.steps) return { scene: i, step: left, dir: 1 };
			left -= s.steps;
		}
	}
	return (
		at(talk, decodeURIComponent(location.hash.slice(2))) ?? {
			scene: 0,
			step: 0,
			dir: 1,
		}
	);
}

/** `<scene-id>/<step>` の位置。そのシーンがなければ null */
function at(talk: TalkDef, state: string): Pos | null {
	const [id, step] = state.split("/");
	const i = talk.scenes.findIndex((s) => s.id === id);
	if (i < 0) return null;
	return { scene: i, step: clampStep(talk, i, Number(step) || 0), dir: 1 };
}

const clampStep = (talk: TalkDef, i: number, step: number) =>
	Math.max(0, Math.min(step, talk.scenes[i].steps - 1));

export function nextPos(talk: TalkDef, p: Pos): Pos | null {
	if (p.step + 1 < talk.scenes[p.scene].steps)
		return { scene: p.scene, step: p.step + 1, dir: 1 };
	if (p.scene + 1 < talk.scenes.length)
		return { scene: p.scene + 1, step: 0, dir: 1 };
	return null;
}

export function prevPos(talk: TalkDef, p: Pos): Pos | null {
	if (p.step > 0) return { scene: p.scene, step: p.step - 1, dir: -1 };
	if (p.scene > 0)
		return {
			scene: p.scene - 1,
			step: talk.scenes[p.scene - 1].steps - 1,
			dir: -1,
		};
	return null;
}

/** 全体の中での位置 (0〜1)。進捗バーに使う */
export function progress(talk: TalkDef, p: Pos) {
	const total = talk.scenes.reduce((n, s) => n + s.steps, 0);
	const done =
		talk.scenes.slice(0, p.scene).reduce((n, s) => n + s.steps, 0) + p.step + 1;
	return { done, total };
}

export function useNav(talk: TalkDef) {
	const [pos, setPos] = useState<Pos>(() => initial(talk));

	useEffect(
		() =>
			onCommand((command) => {
				if (command.type !== "page:at") return;
				const to = at(talk, String(command.state));
				if (!to) return;
				setPos((p) => {
					const ahead = to.scene - p.scene || to.step - p.step;
					if (ahead === 0) return p;
					const dir = ahead < 0 ? -1 : 1;
					return { ...to, dir, led: true, cut: command.cut === true };
				});
			}),
		[talk],
	);

	useEffect(() => {
		const state = `${talk.scenes[pos.scene].id}/${pos.step}`;
		tellPage({ type: "stage:at", state, led: pos.led });
		// 枠の中では、外が URL を変える
		if (embedded) return;
		history.replaceState(null, "", `${location.search}#/${state}`);
	}, [pos, talk]);

	const next = useCallback(() => setPos((p) => nextPos(talk, p) ?? p), [talk]);
	const prev = useCallback(() => setPos((p) => prevPos(talk, p) ?? p), [talk]);
	const jump = useCallback(
		(scene: number, step = 0) =>
			setPos((p) => ({
				scene,
				step: clampStep(talk, scene, step),
				dir: scene < p.scene ? -1 : 1,
			})),
		[talk],
	);
	return { pos, next, prev, jump };
}

/** 共通のキー操作。追加の操作は extra に渡す */
export function useKeys(handlers: {
	next: () => void;
	prev: () => void;
	extra?: Record<string, () => void>;
}) {
	useEffect(() => {
		const onKey = (e: KeyboardEvent) => {
			if (e.metaKey || e.ctrlKey || e.altKey) return;
			// リンクやボタンを選んでいるときは、押す操作を奪わない
			const onControl = (e.target as Element).closest("a[href], button");
			if (onControl && (e.key === "Enter" || e.key === " ")) return;
			if (
				["ArrowRight", "ArrowDown", " ", "PageDown", "Enter"].includes(e.key)
			) {
				e.preventDefault();
				handlers.next();
			} else if (
				["ArrowLeft", "ArrowUp", "PageUp", "Backspace"].includes(e.key)
			) {
				e.preventDefault();
				handlers.prev();
			} else handlers.extra?.[e.key]?.();
		};
		addEventListener("keydown", onKey);
		return () => removeEventListener("keydown", onKey);
	}, [handlers]);
}

/** 枠に収まる縮尺 */
export function useFit(
	box: () => { w: number; h: number },
	W: number,
	H: number,
) {
	const calc = () => {
		const b = box();
		return Math.min(b.w / W, b.h / H);
	};
	const [s, setS] = useState(calc);
	useEffect(() => {
		const on = () => setS(calc());
		on();
		addEventListener("resize", on);
		return () => removeEventListener("resize", on);
	});
	return s;
}

/** 画面の左 1/4 をタップすると戻り、それ以外は進む。横スワイプでも送る */
export function usePointer(next: () => void, prev: () => void) {
	const from = useRef<number | null>(null);
	return {
		onClick: (e: React.MouseEvent) => {
			const r = e.currentTarget.getBoundingClientRect();
			if (e.clientX - r.left < r.width / 4) prev();
			else next();
		},
		onTouchStart: (e: React.TouchEvent) => {
			from.current = e.touches[0].clientX;
		},
		onTouchEnd: (e: React.TouchEvent) => {
			if (from.current === null) return;
			const dx = e.changedTouches[0].clientX - from.current;
			from.current = null;
			if (Math.abs(dx) > 50) {
				e.preventDefault();
				if (dx < 0) next();
				else prev();
			}
		},
	};
}
