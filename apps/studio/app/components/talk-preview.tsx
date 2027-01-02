// 作品の画面に置く、動いている書きかけ。AI が書き換えたら、裏で開いてから入れ替える。

import { useEffect, useRef, useState } from "react";
import type { TalkInfo } from "../../stage/runtime/app";
import type { PageCommand, StageMessage } from "../../stage/runtime/page";
import { syncWindows } from "../../stage/sync";

/** 動かない版になってから、その理由を見せるまで。AI が書いている途中の版は見せない */
const PATIENCE = 30_000;

interface Frame {
	version: number;
	src: string;
	info: TalkInfo | null;
	shown: boolean;
}

export function useTalkPreview(
	{ draftUrl: url, playUrl }: { draftUrl: string; playUrl: string },
	version: number,
) {
	const [frames, setFrames] = useState<Frame[]>([]);
	const [state, setState] = useState<string | null>(null);
	/** いまの版が動かない */
	const [broken, setBroken] = useState(false);
	const windows = useRef(new Map<number, HTMLIFrameElement>());
	const at = useRef<string | null>(null);
	/** 一度でも位置を知らせてきた版 */
	const arrived = useRef(new Set<number>());
	// URL は 1 時間ごとに変わる。開いているものは動き続けるので、中身が変わるまで開き直さない
	const latestUrl = useRef(url);
	latestUrl.current = url;

	/** 見ていたところから始める */
	const srcOf = (url: string) => (at.current ? `${url}#/${at.current}` : url);

	// biome-ignore lint/correctness/useExhaustiveDependencies: srcOf は ref だけを読む
	useEffect(() => {
		setBroken(false);
		setFrames((old) => [
			...old.filter((f) => f.shown && f.version !== version),
			{
				version,
				src: srcOf(latestUrl.current),
				info: null,
				shown: false,
			},
		]);
	}, [version]);
	// 前に読んだときの URL は、もう開けないことがある。まだ映っていなければ、新しい URL で開き直す
	// biome-ignore lint/correctness/useExhaustiveDependencies: srcOf は ref だけを読む
	useEffect(() => {
		const src = srcOf(url);
		setFrames((old) => old.map((f) => (f.shown ? f : { ...f, src })));
	}, [url]);

	// 再生や発表者ビューの窓で送ったら、ここも付いていく
	const sync = useRef<ReturnType<typeof syncWindows> | null>(null);
	useEffect(() => {
		const windowsNow = windows.current;
		sync.current = syncWindows(playUrl, (to) => {
			const command: PageCommand = { type: "page:at", state: to };
			for (const frame of windowsNow.values()) {
				frame.contentWindow?.postMessage(command, "*");
			}
		});
		return () => sync.current?.close();
	}, [playUrl]);

	useEffect(() => {
		const show = (v: number) =>
			setFrames((old) =>
				old.some((f) => f.version === v && !f.shown)
					? old
							.filter((f) => f.version === v)
							.map((f) => ({ ...f, shown: true }))
					: old,
			);
		let timer: ReturnType<typeof setTimeout> | undefined;
		const onMessage = (e: MessageEvent<StageMessage | undefined>) => {
			const sender = [...windows.current].find(
				([, frame]) => frame.contentWindow === e.source,
			);
			if (!sender || !e.data) return;
			const [from, frame] = sender;
			const message = e.data;
			if (message.type === "stage:talk") {
				setFrames((old) =>
					old.map((f) =>
						f.version === from ? { ...f, info: message.talk } : f,
					),
				);
			} else if (message.type === "stage:at") {
				const isFirst = !arrived.current.has(from);
				arrived.current.add(from);
				show(from);
				// 裏で開いている間に先へ送られていたら、開いた所へ戻さず、いまの所へ連れていく
				const openedAt = decodeURIComponent(frame.src.split("#/")[1] ?? "");
				const now = at.current;
				if (isFirst && now && now !== openedAt && message.state === openedAt) {
					const command: PageCommand = { type: "page:at", state: now };
					frame.contentWindow?.postMessage(command, "*");
					return;
				}
				at.current = message.state;
				setState(message.state);
				sync.current?.tell(message.state);
			} else if (message.type === "stage:fullscreen") {
				if (document.fullscreenElement) document.exitFullscreen();
				else frame.requestFullscreen().catch(() => {});
			} else if (message.type === "stage:presenter") {
				openPresenter(playUrl, at.current);
			} else if (message.type === "stage:error" && from === version) {
				setBroken(true);
				clearTimeout(timer);
				timer = setTimeout(() => show(from), PATIENCE);
			}
		};
		window.addEventListener("message", onMessage);
		return () => {
			clearTimeout(timer);
			window.removeEventListener("message", onMessage);
		};
	}, [version, playUrl]);

	/** その状態へ送る。再生や発表者ビューの窓も付いてくる */
	const goTo = (to: string) => {
		// 入れ替えの途中で届かなくても、新しいほうが開いたときに連れていく
		at.current = to;
		const command: PageCommand = { type: "page:at", state: to };
		for (const frame of windows.current.values()) {
			frame.contentWindow?.postMessage(command, "*");
		}
	};

	return {
		frames,
		windows,
		state,
		goTo,
		/** 公開の欄に入れる題や日付。いまの版が動かない間は null */
		info: broken ? null : (frames.find((f) => f.shown)?.info ?? null),
	};
}

/** 発表者ビューを、いま見ている所から開く */
export const openPresenter = (playUrl: string, state: string | null) =>
	window.open(
		`${playUrl}?presenter${state ? `#/${encodeURI(state)}` : ""}`,
		"stage-presenter",
		"width=1440,height=900",
	);

interface TalkPreviewProps {
	preview: ReturnType<typeof useTalkPreview>;
	title: string;
}

export function TalkPreview({ preview, title }: TalkPreviewProps) {
	const { frames, windows } = preview;
	const first = !frames.some((f) => f.shown);
	return (
		<div className="relative aspect-video w-full overflow-hidden rounded-lg border border-line-subtle bg-surface-sunken">
			{frames.map((f) => (
				<iframe
					allow="fullscreen"
					// 中は書いた人のコード。返すときにも同じように閉じ込めている
					sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox"
					// 裏で開いている間も描かせておきたいので、消さずに透かす
					className={`absolute inset-0 size-full ${f.shown || first ? "" : "pointer-events-none opacity-0"}`}
					inert={!f.shown && !first}
					key={f.version}
					ref={(el) => {
						if (el) windows.current.set(f.version, el);
						else windows.current.delete(f.version);
					}}
					src={f.src}
					title={title}
				/>
			))}
		</div>
	);
}
