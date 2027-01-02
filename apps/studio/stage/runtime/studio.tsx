// 作品の画面（app/components/deck.tsx）に映すもの。どのスライドを見せるかは枠の外が決め、
// ここは、押されたことを知らせて、言われたものを映すだけにする。

import { MotionConfig, MotionGlobalConfig } from "motion/react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { type Shortcut, shortcutOf } from "../shortcuts";
import { H, W } from "./config";
import { onLink } from "./framed";
import { useFit, useNav, usePointer } from "./nav";
import { tellPage } from "./page";
import { LiveStage, Scaled } from "./player";
import { StaticFrame } from "./scene";
import type { TalkDef } from "./types";

const press = (shortcut: Shortcut) =>
	tellPage({ type: "stage:press", shortcut });

function usePresses() {
	useEffect(() => {
		const onKey = (e: KeyboardEvent) => {
			const shortcut = shortcutOf(e);
			if (!shortcut) return;
			e.preventDefault();
			press(shortcut);
		};
		addEventListener("keydown", onKey);
		return () => removeEventListener("keydown", onKey);
	}, []);
}

/** いま見ているスライド。押すと、再生と同じように進む */
export function Editing({ talk }: { talk: TalkDef }) {
	const { pos } = useNav(talk);
	const scale = useFit(() => ({ w: innerWidth, h: innerHeight }), W, H);
	usePresses();
	const pointer = usePointer(
		() => press("next"),
		() => press("previous"),
	);

	// 見渡すために移ったときは、登場の動きを待たせず、終わりの姿をすぐに出す
	MotionGlobalConfig.skipAnimations = pos.cut === true;
	const cuts = useRef({ pos, count: 0 });
	if (pos.cut && cuts.current.pos !== pos) {
		cuts.current = { pos, count: cuts.current.count + 1 };
	}
	return (
		<MotionConfig reducedMotion="user">
			<div className="player-stage" {...pointer}>
				{/* biome-ignore lint/a11y/noStaticElementInteractions lint/a11y/useKeyWithClickEvents: リンク自身がキーで押せる */}
				<div onClick={onLink}>
					<Scaled scale={scale}>
						<LiveStage key={cuts.current.count} talk={talk} pos={pos} />
					</Scaled>
				</div>
			</div>
		</MotionConfig>
	);
}

/** 作品の一覧に出す、1 枚目 */
export function Cover({ talk }: { talk: TalkDef }) {
	const scale = useFit(() => ({ w: innerWidth, h: innerHeight }), W, H);
	return (
		<Scaled scale={scale}>
			<StaticFrame talk={talk} index={0} step={talk.scenes[0].steps - 1} />
		</Scaled>
	);
}

/** これより低い枠では、横 1 列に並べる */
const ROW = 140;
const GAP = 12;
/** 番号を置く幅 */
const NUMBER = 24;

/** 枠の大きさに合わせた並べ方。細長ければ 1 列、広ければ格子にする */
function layoutOf(w: number, h: number) {
	if (h < ROW) {
		return { kind: "row", columns: 0, width: ((h - 2 * GAP) * W) / H } as const;
	}
	if (w < 300) {
		return { kind: "column", columns: 1, width: w - NUMBER - 2 * GAP } as const;
	}
	const columns = Math.max(2, Math.round(w / 300));
	return {
		kind: "grid",
		columns,
		width: (w - (columns + 1) * 2 * GAP) / columns,
	} as const;
}

/** 縮小版の並び。枠を広げると、一覧になる */
export function Strip({ talk }: { talk: TalkDef }) {
	const { pos } = useNav(talk);
	const [layout, setLayout] = useState(() => layoutOf(innerWidth, innerHeight));
	const list = useRef<HTMLDivElement>(null);
	usePresses();

	useEffect(() => {
		const onResize = () => {
			// ほかの画面を見ている間は、枠の大きさがなくなる
			if (innerWidth > 0) setLayout(layoutOf(innerWidth, innerHeight));
		};
		addEventListener("resize", onResize);
		return () => removeEventListener("resize", onResize);
	}, []);

	// AI が書き換えて開き直したときは、見ていた所に戻す
	const first = useRef(true);
	// biome-ignore lint/correctness/useExhaustiveDependencies: 並べ方が変わったときも、いまのスライドを見せる
	useLayoutEffect(() => {
		const box = list.current;
		const item = box?.children[pos.scene] as HTMLElement | undefined;
		if (!box || !item) return;
		const top = Number(new URLSearchParams(location.search).get("top"));
		if (first.current && top > 0) box.scrollTop = top;
		else item.scrollIntoView({ block: "nearest", inline: "nearest" });
		first.current = false;
		// キーで送っている間は、選んだ枠も一緒に動かす
		if (box.contains(document.activeElement)) {
			item.focus({ preventScroll: true });
		}
	}, [pos.scene, layout.kind]);

	return (
		<div
			className="strip"
			data-layout={layout.kind}
			onScroll={(e) =>
				tellPage({ type: "stage:scroll", top: e.currentTarget.scrollTop })
			}
			ref={list}
			style={
				layout.kind === "grid"
					? { gridTemplateColumns: `repeat(${layout.columns}, max-content)` }
					: undefined
			}
		>
			{talk.scenes.map((scene, i) => (
				<button
					aria-current={i === pos.scene || undefined}
					aria-label={`${i + 1}. ${scene.title ?? scene.id}`}
					className="strip-item"
					key={scene.id}
					onClick={() => tellPage({ type: "stage:pick", scene: scene.id })}
					tabIndex={i === pos.scene ? 0 : -1}
					type="button"
				>
					<span className="strip-number">{i + 1}</span>
					<Thumbnail index={i} talk={talk} width={layout.width} />
				</button>
			))}
		</div>
	);
}

/** 近くまで送られたときに描く。枚数が多くても、開くのを待たせない */
function Thumbnail({
	talk,
	index,
	width,
}: {
	talk: TalkDef;
	index: number;
	width: number;
}) {
	const box = useRef<HTMLDivElement>(null);
	const [near, setNear] = useState(false);
	useEffect(() => {
		if (near || !box.current) return;
		const observer = new IntersectionObserver(
			(entries) => entries.some((e) => e.isIntersecting) && setNear(true),
			{ rootMargin: "400px" },
		);
		observer.observe(box.current);
		return () => observer.disconnect();
	}, [near]);
	return (
		<div
			className="strip-frame"
			inert
			ref={box}
			style={{ width, height: (width * H) / W }}
		>
			{near && (
				<Scaled scale={width / W}>
					<StaticFrame
						index={index}
						step={talk.scenes[index].steps - 1}
						talk={talk}
					/>
				</Scaled>
			)}
		</div>
	);
}
