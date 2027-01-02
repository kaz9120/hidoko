// 公開用の画面。資料を読むことだけに絞る。発表者ビューとノートは出さない。
// ステージの下の帯に、送り・一覧・全画面と、テキスト (AI に渡す用) と PDF の書き出しを置く

import { MotionConfig } from "motion/react";
import { useState } from "react";
import { copy as text } from "../copy";
import { CONFIG, H, W } from "./config";
import { progress, useFit, useKeys, useNav, usePointer } from "./nav";
import { LiveStage, Overview, Scaled } from "./player";
import type { TalkDef } from "./types";

const BAR = 56;
const narrow = () => innerWidth < 720;

export function PublicPlayer({ talk }: { talk: TalkDef }) {
	const { pos, next, prev, jump } = useNav(talk);
	const [overview, setOverview] = useState(false);
	const [copied, setCopied] = useState(false);
	const pad = narrow() ? 0 : 32;
	const scale = useFit(
		() => ({ w: innerWidth - pad * 2, h: innerHeight - BAR - pad * 2 }),
		W,
		H,
	);
	const fullscreen = () =>
		document.fullscreenElement
			? document.exitFullscreen()
			: document.documentElement.requestFullscreen();

	useKeys({
		next,
		prev,
		extra: {
			o: () => setOverview((v) => !v),
			g: () => setOverview((v) => !v),
			Escape: () => setOverview(false),
			f: fullscreen,
		},
	});

	const onCopy = async () => {
		// 押したあとに取りに行くので、中身は Promise のまま渡す (待ってから書くと Safari が断る)
		const body = fetch(CONFIG.text ?? "").then((res) => res.blob());
		await navigator.clipboard.write([
			new ClipboardItem({
				"text/plain": body.then((b) => new Blob([b], { type: "text/plain" })),
			}),
		]);
		setCopied(true);
		setTimeout(() => setCopied(false), 2000);
	};

	const pointer = usePointer(next, prev);
	const { done, total } = progress(talk, pos);
	return (
		<MotionConfig reducedMotion="user">
			<div className="public" data-theme={talk.theme?.name}>
				<div className="public-main">
					<div className="player-stage public-stage" {...pointer}>
						<Scaled scale={scale}>
							<LiveStage talk={talk} pos={pos} />
						</Scaled>
					</div>
				</div>
				<div className="public-bar" style={{ height: BAR }}>
					<div className="public-nav">
						<button
							type="button"
							onClick={prev}
							aria-label={text.previous}
							disabled={done === 1}
						>
							‹
						</button>
						<span className="public-pos">
							{done} / {total}
						</span>
						<button
							type="button"
							onClick={next}
							aria-label={text.next}
							disabled={done === total}
						>
							›
						</button>
					</div>
					<div className="public-title">{talk.title}</div>
					<div className="public-actions">
						<button type="button" onClick={() => setOverview(true)}>
							{text.overview}
						</button>
						<button type="button" onClick={fullscreen} className="public-wide">
							{text.fullscreen}
						</button>
						{CONFIG.text && (
							<button type="button" onClick={onCopy}>
								{copied ? text.copied : text.copyText}
							</button>
						)}
						{CONFIG.pdf && (
							<a href={CONFIG.pdf} download>
								{text.pdf}
							</a>
						)}
					</div>
				</div>
				<div className="public-progress">
					<div style={{ width: `${(done / total) * 100}%` }} />
				</div>
				{overview && (
					<Overview
						talk={talk}
						current={pos.scene}
						onPick={(i) => {
							jump(i);
							setOverview(false);
						}}
						onClose={() => setOverview(false)}
					/>
				)}
			</div>
		</MotionConfig>
	);
}
