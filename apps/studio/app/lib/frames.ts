// 動いている書きかけを映す枠。AI が書き換えたら、新しい版を裏で開き、動いてから入れ替える。

import { useEffect, useRef, useState } from "react";
import type { TalkInfo } from "../../stage/runtime/app";
import type { PageCommand, StageMessage } from "../../stage/runtime/page";

/** 動かない版になってから、その理由を見せるまで。AI が書いている途中の版は見せない */
const PATIENCE = 30_000;

interface Frame {
	version: number;
	src: string;
	info: TalkInfo | null;
	shown: boolean;
}

interface Options {
	url: string;
	version: number;
	/** 枠の中の見せ方。url のあとに付ける */
	view: () => string;
	/** 新しい版が動き出した。まだ前の位置にいるかもしれない */
	onShow?: (info: TalkInfo | null) => void;
	onMessage: (message: StageMessage, frame: HTMLIFrameElement) => void;
}

export function useFrames({ url, version, view, onShow, onMessage }: Options) {
	const [frames, setFrames] = useState<Frame[]>([]);
	/** いまの版が動かない */
	const [broken, setBroken] = useState(false);
	const windows = useRef(new Map<number, HTMLIFrameElement>());
	const infos = useRef(new Map<number, TalkInfo>());
	/** 一度でも映した版 */
	const arrived = useRef(new Set<number>());
	const latest = useRef({ url, view, onShow, onMessage });
	latest.current = { url, view, onShow, onMessage };

	const srcOf = () => latest.current.url + latest.current.view();

	// biome-ignore lint/correctness/useExhaustiveDependencies: srcOf は ref だけを読む
	useEffect(() => {
		setBroken(false);
		setFrames((old) => [
			...old.filter((f) => f.shown && f.version !== version),
			{ version, src: srcOf(), info: null, shown: false },
		]);
	}, [version]);
	// URL は 1 時間ごとに変わり、前のものは開けなくなる。映っているものは動き続けるので開き直さず、
	// まだ映っていなければ、新しい URL で開き直す
	// biome-ignore lint/correctness/useExhaustiveDependencies: srcOf は ref だけを読む
	useEffect(() => {
		const src = srcOf();
		setFrames((old) => old.map((f) => (f.shown ? f : { ...f, src })));
	}, [url]);

	useEffect(() => {
		const show = (v: number) => {
			setFrames((old) =>
				old.some((f) => f.version === v && !f.shown)
					? old
							.filter((f) => f.version === v)
							.map((f) => ({ ...f, shown: true }))
					: old,
			);
			latest.current.onShow?.(infos.current.get(v) ?? null);
		};
		let timer: ReturnType<typeof setTimeout> | undefined;
		const listen = (e: MessageEvent<StageMessage | undefined>) => {
			const sender = [...windows.current].find(
				([, frame]) => frame.contentWindow === e.source,
			);
			if (!sender || !e.data) return;
			const [from, frame] = sender;
			const message = e.data;
			if (message.type === "stage:talk") {
				infos.current.set(from, message.talk);
				setFrames((old) =>
					old.map((f) =>
						f.version === from ? { ...f, info: message.talk } : f,
					),
				);
			} else if (message.type === "stage:error") {
				if (from !== version) return;
				setBroken(true);
				clearTimeout(timer);
				timer = setTimeout(() => show(from), PATIENCE);
			} else {
				if (message.type === "stage:at" && !arrived.current.has(from)) {
					arrived.current.add(from);
					show(from);
				}
				latest.current.onMessage(message, frame);
			}
		};
		window.addEventListener("message", listen);
		return () => {
			clearTimeout(timer);
			window.removeEventListener("message", listen);
		};
	}, [version]);

	return {
		frames,
		windows,
		/** 裏で開いている版にも送るので、入れ替わったときに同じ所にいる */
		send: (command: PageCommand) => {
			for (const frame of windows.current.values()) {
				frame.contentWindow?.postMessage(command, "*");
			}
		},
		/** いま映っている版の、題とスライドの並び */
		shown: frames.find((f) => f.shown)?.info ?? null,
		broken,
	};
}
export type Frames = ReturnType<typeof useFrames>;
