// 作品の画面で、いま見ているスライドを決める。スライドと縮小版の並びの枠、再生、発表者ビューの
// 窓は、どれもここに合わせて動く。

import { useEffect, useRef, useState } from "react";
import { pageAt, pagesOf } from "../../stage/pages";
import type { TalkInfo } from "../../stage/runtime/app";
import type { PageCommand } from "../../stage/runtime/page";
import { type Shortcut, shortcutOf } from "../../stage/shortcuts";
import { syncWindows } from "../../stage/sync";
import { useFrames } from "./frames";

type Scenes = TalkInfo["scenes"];

interface Place {
	scene: number;
	step: number;
}

function placeOf(scenes: Scenes, state: string | null): Place | null {
	const [id, step] = state?.split("/") ?? [];
	const scene = scenes.findIndex((s) => s.id === id);
	const last = (scenes[scene]?.steps ?? 1) - 1;
	return scene < 0
		? null
		: { scene, step: Math.min(Math.max(Number(step) || 0, 0), last) };
}

/** 隣の状態。端では null */
function neighbor(scenes: Scenes, at: Place, by: 1 | -1): Place | null {
	const step = at.step + by;
	if (step >= 0 && step < (scenes[at.scene]?.steps ?? 0))
		return { ...at, step };
	const next = scenes[at.scene + by];
	return next
		? { scene: at.scene + by, step: by > 0 ? 0 : next.steps - 1 }
		: null;
}

/** 開いたときの位置。読み直しても、リンクを開いても、見ていた所から始める */
const fromUrl = () => {
	const hash = decodeURIComponent(window.location.hash.slice(1));
	return /^[^/]+\/\d+$/.test(hash) ? hash : null;
};

interface Options {
	talk: { draftUrl: string; playUrl: string };
	version: number;
	/** キーを受け取ってよいか */
	active: boolean;
	/** 位置のほかのキー */
	onShortcut: (shortcut: Shortcut) => void;
}

export function useDeck({ talk, version, active, onShortcut }: Options) {
	const { draftUrl, playUrl } = talk;
	const [state, setState] = useState(fromUrl);
	/** 枠の中からの知らせは、描き直す前にも届くので、いまの位置は ref で持つ */
	const at = useRef(state);
	const scenes = useRef<Scenes>([]);
	/** 最後に見ていたのが何枚目か。いまの版にない所へ移っても、その近くから送れるようにする */
	const near = useRef(0);
	const top = useRef(0);
	/** 再生の枠 */
	const show = useRef<HTMLIFrameElement>(null);

	const hash = () => (at.current ? `#/${at.current}` : "");
	const stage = useFrames({
		url: draftUrl,
		version,
		view: () => `?edit${hash()}`,
		onShow: (info) => {
			if (info) settle(info.scenes);
		},
		onMessage: (message, frame) => {
			if (message.type === "stage:press") pressInFrame(message.shortcut);
			// 裏で開いている間に先へ送られていたら、いまの所へ連れていく
			else if (
				message.type === "stage:at" &&
				!message.led &&
				at.current &&
				message.state !== at.current
			) {
				const command: PageCommand = {
					type: "page:at",
					state: at.current,
					cut: true,
				};
				frame.contentWindow?.postMessage(command, "*");
			}
		},
	});
	const strip = useFrames({
		url: draftUrl,
		version,
		view: () => `?strip&top=${Math.round(top.current)}${hash()}`,
		onMessage: (message) => {
			if (message.type === "stage:press") pressInFrame(message.shortcut);
			else if (message.type === "stage:scroll") top.current = message.top;
			else if (message.type === "stage:pick") {
				openPage(Number(message.page));
				press("close");
			}
		},
	});

	// 再生のタブや発表者ビューの窓で送ったら、ここも付いていく
	const sync = useRef<ReturnType<typeof syncWindows> | null>(null);
	// biome-ignore lint/correctness/useExhaustiveDependencies: move は ref だけを読む
	useEffect(() => {
		sync.current = syncWindows(playUrl, (to) => move(to, { from: "window" }));
		return () => sync.current?.close();
	}, [playUrl]);

	interface How {
		/** 動きを見せずに移る */
		cut?: boolean;
		/** 先に移っているもの。送り返さない */
		from?: "window" | "show";
		/** 再生と発表者ビューは動かさない */
		alone?: boolean;
	}
	function move(to: string, { cut = false, from, alone }: How = {}) {
		if (to === at.current) return;
		at.current = to;
		const place = placeOf(scenes.current, to);
		if (place) near.current = pageAt(pagesOf(scenes.current), place);
		setState(to);
		const command: PageCommand = { type: "page:at", state: to, cut };
		stage.send(command);
		strip.send(command);
		if (alone) return;
		if (from !== "show") {
			show.current?.contentWindow?.postMessage(command, "*");
		}
		// 窓から届いた分は、送り返されずに、届いた印だけが消える
		sync.current?.tell(to);
	}
	const moveTo = (place: Place | null, how?: How) => {
		const scene = place && scenes.current[place.scene];
		if (scene) move(`${scene.id}/${place.step}`, how);
	};
	/** その 1 枚の、全部が出そろった姿を見せる。縮小版と同じ絵になる */
	const openPage = (index: number, how?: How) => {
		const page = pagesOf(scenes.current)[index];
		if (page) {
			moveTo({ scene: page.scene, step: page.last }, { cut: true, ...how });
		}
	};

	/**
	 * スライドが新しくなった。見ていたスライドがなくなっていたら、同じあたりに留まる。
	 * 再生と発表者ビューは前の版を映し続けるので、動かさない
	 */
	function settle(next: Scenes) {
		scenes.current = next;
		const pages = pagesOf(next);
		near.current = Math.min(near.current, pages.length - 1);
		if (at.current && !placeOf(next, at.current)) {
			return openPage(near.current, { alone: true });
		}
		// 状態の数が減っていたら、最後の状態に合わせる
		const place = placeOf(next, at.current) ?? { scene: 0, step: 0 };
		near.current = pageAt(pages, place);
		at.current = `${next[place.scene]?.id}/${place.step}`;
		setState(at.current);
	}

	function press(shortcut: Shortcut) {
		const pages = pagesOf(scenes.current);
		const page = near.current;
		const now = placeOf(scenes.current, at.current) ?? {
			scene: pages[page]?.scene ?? 0,
			step: 0,
		};
		if (pages.length > 0) {
			const last = pages.length - 1;
			const jumps: Partial<Record<Shortcut, number>> = {
				nextSlide: Math.min(page + 1, last),
				previousSlide: Math.max(page - 1, 0),
				first: 0,
				last,
			};
			const jump = jumps[shortcut];
			if (jump !== undefined) return openPage(jump);
			if (shortcut === "next" || shortcut === "previous") {
				const by = shortcut === "next" ? 1 : -1;
				return moveTo(neighbor(scenes.current, now, by));
			}
		}
		onShortcut(shortcut);
	}

	/** ほかの画面を出している間は、枠の中から来たキーも受け取らない */
	function pressInFrame(shortcut: Shortcut) {
		if (active) press(shortcut);
	}

	const latest = useRef(press);
	latest.current = press;
	useEffect(() => {
		if (!active) return;
		const onKey = (e: KeyboardEvent) => {
			const shortcut = shortcutOf(e);
			// 探す窓は、どの画面でも開けるように、外側の枠（shell.tsx）が受け取る
			if (!shortcut || shortcut === "search") return;
			e.preventDefault();
			latest.current(shortcut);
		};
		window.addEventListener("keydown", onKey);
		return () => window.removeEventListener("keydown", onKey);
	}, [active]);

	const { shown, broken } = stage;
	const place = shown && placeOf(shown.scenes, state);
	const pages = shown ? pagesOf(shown.scenes) : [];
	const index = place ? pageAt(pages, place) : -1;
	const page = pages[index];
	// 読み直したときに戻れるように、URL に残す。はじめのスライドでは付けない。続けて書き換えると
	// 断るブラウザがあるので、止まるのを待つ
	const isStart = !place || (place.scene === 0 && place.step === 0);
	useEffect(() => {
		if (!shown) return;
		const timer = setTimeout(() => {
			const { pathname, search } = window.location;
			const mark = isStart || !state ? "" : `#${encodeURI(state)}`;
			window.history.replaceState(
				window.history.state,
				"",
				pathname + search + mark,
			);
		}, 300);
		return () => clearTimeout(timer);
	}, [state, shown, isStart]);

	return {
		stage,
		strip,
		show,
		press,
		move,
		/** scene/step */
		state,
		/** いま見ている 1 枚。number は 1 から数える */
		page:
			place && page
				? {
						...page,
						number: index + 1,
						id: shown.scenes[place.scene]?.id ?? "",
						step: place.step,
					}
				: null,
		count: pages.length,
		canGo: (by: 1 | -1) =>
			!!place && !!shown && neighbor(shown.scenes, place, by) !== null,
		has: (to: string) => {
			const [id, step] = to.split("/");
			const scene = shown?.scenes.find((s) => s.id === id);
			return scene !== undefined && Number(step) < scene.steps;
		},
		/** 共有の欄に入れる題や日付。いまの版が動かない間は null */
		info: broken ? null : shown,
	};
}
export type Deck = ReturnType<typeof useDeck>;
