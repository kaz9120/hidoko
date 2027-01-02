// 共有したページの枠の中。スライドだけを映し、操作の帯は枠の外（stage/frame.ts）が持つ。
// 別のサイトとして動くので、外とは知らせを送り合うことだけができる。

import { MotionConfig } from "motion/react";
import { type MouseEvent, useEffect, useState } from "react";
import { H, W } from "./config";
import { progress, useFit, useKeys, useNav, usePointer } from "./nav";
import { type PageCommand, tellPage } from "./page";
import { LiveStage, Overview, Scaled } from "./player";
import type { TalkDef } from "./types";

/** リンクは新しいタブで開き、スライドは進めない */
const onLink = (e: MouseEvent) => {
	const link = (e.target as Element).closest("a[href]");
	if (!link) return;
	link.setAttribute("target", "_blank");
	link.setAttribute("rel", "noopener");
	e.stopPropagation();
};

export function FramedPlayer({ talk }: { talk: TalkDef }) {
	const { pos, next, prev, jump } = useNav(talk);
	const [overview, setOverview] = useState(false);
	const scale = useFit(() => ({ w: innerWidth, h: innerHeight }), W, H);
	const { done, total } = progress(talk, pos);

	useEffect(() => tellPage({ type: "stage:page", done, total }), [done, total]);
	useEffect(
		() => tellPage({ type: "stage:overview", open: overview }),
		[overview],
	);

	const commands: Record<PageCommand["type"], () => void> = {
		"page:next": next,
		"page:previous": prev,
		"page:overview": () => setOverview((v) => !v),
		"page:close": () => setOverview(false),
	};
	useEffect(() => {
		const onMessage = (e: MessageEvent<PageCommand | undefined>) => {
			if (e.source !== window.parent || !e.data) return;
			if (Object.hasOwn(commands, e.data.type)) commands[e.data.type]();
		};
		addEventListener("message", onMessage);
		return () => removeEventListener("message", onMessage);
	});

	useKeys({
		next,
		prev,
		extra: {
			o: commands["page:overview"],
			g: commands["page:overview"],
			Escape: commands["page:close"],
			f: () => tellPage({ type: "stage:fullscreen" }),
		},
	});

	const pointer = usePointer(next, prev);
	return (
		<MotionConfig reducedMotion="user">
			<div className="framed" data-theme={talk.theme.name}>
				<div className="player-stage" {...pointer}>
					{/* biome-ignore lint/a11y/noStaticElementInteractions lint/a11y/useKeyWithClickEvents: リンク自身がキーで押せる */}
					<div onClick={onLink}>
						<Scaled scale={scale}>
							<LiveStage talk={talk} pos={pos} />
						</Scaled>
					</div>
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
