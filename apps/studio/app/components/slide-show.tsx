// その場での再生。画面いっぱいに出し、抜けると作品の画面に戻る。

import { useEffect, useRef, useState } from "react";
import type { Deck } from "~/lib/deck";
import { keepAwake } from "../../stage/awake";
import type { StageMessage } from "../../stage/runtime/page";
import { SANDBOX } from "./frame-stack";

const at = (state: string | null) => (state ? `#/${encodeURI(state)}` : "");

/** 発表者ビューを、いま見ている所から開く */
export const openPresenter = (playUrl: string, state: string | null) =>
	window.open(
		`${playUrl}?presenter${at(state)}`,
		"stage-presenter",
		"width=1440,height=900",
	);

interface SlideShowProps {
	deck: Deck;
	talk: { draftUrl: string; playUrl: string };
	title: string;
	/** はじめに見せる状態 */
	from: string | null;
	onClose: () => void;
}

export function SlideShow({
	deck,
	talk,
	title,
	from,
	onClose,
}: SlideShowProps) {
	const { playUrl } = talk;
	const box = useRef<HTMLDivElement>(null);
	// 見せている間に AI が書き換えても、開き直さない
	const [src] = useState(`${talk.draftUrl}?play${at(from)}`);
	const latest = useRef({ deck, onClose });
	latest.current = { deck, onClose };
	/** 発表者ビューを開いたとき。ブラウザは、窓を開くと画面いっぱいを解く */
	const left = useRef(0);

	// biome-ignore lint/correctness/useExhaustiveDependencies: 開いたときの位置から、1 回だけ始める
	useEffect(() => {
		const close = () => latest.current.onClose();
		const onChange = () => {
			// 客席に話すことを見せないように、窓を開いたせいで解けたときは、スライドを出したままにする
			if (document.fullscreenElement) return;
			if (Date.now() - left.current > 2000) close();
			left.current = 0;
		};
		document.addEventListener("fullscreenchange", onChange);
		// 画面いっぱいにできなければ、別のタブで再生する
		box.current?.requestFullscreen().catch(() => {
			window.open(playUrl + at(from), "_blank", "noreferrer");
			close();
		});
		const release = keepAwake();
		return () => {
			document.removeEventListener("fullscreenchange", onChange);
			release();
		};
	}, []);

	const { show } = deck;
	useEffect(() => {
		const onMessage = (e: MessageEvent<StageMessage | undefined>) => {
			if (!e.data || e.source !== show.current?.contentWindow) return;
			const message = e.data;
			if (message.type === "stage:at" && !message.led) {
				const state = String(message.state);
				latest.current.deck.move(state, { from: "show", cut: true });
			} else if (message.type === "stage:fullscreen") {
				if (document.fullscreenElement) document.exitFullscreen();
				else box.current?.requestFullscreen().catch(() => {});
			} else if (message.type === "stage:close") {
				if (!document.fullscreenElement) latest.current.onClose();
			} else if (message.type === "stage:presenter") {
				left.current = Date.now();
				openPresenter(playUrl, latest.current.deck.state);
			}
		};
		window.addEventListener("message", onMessage);
		return () => window.removeEventListener("message", onMessage);
	}, [show, playUrl]);

	return (
		<div className="fixed inset-0 z-50 bg-surface" ref={box}>
			<iframe
				allow="fullscreen"
				className="size-full"
				// キーで送れるように、枠の中を選んでおく
				onLoad={(e) => e.currentTarget.focus()}
				ref={show}
				sandbox={SANDBOX}
				src={src}
				title={title}
			/>
		</div>
	);
}
