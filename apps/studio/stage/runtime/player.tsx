// 発表用の画面。ライブ再生・発表者ビュー・一覧・ノート。公開用の画面は public.tsx

import { fill } from "app-kit/copy";
import { MotionConfig, motion } from "motion/react";
import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { talkSeconds } from "../../workers/talks/storyboard";
import { copy } from "../copy";
import { H, PLAY, panT, W } from "./config";
import {
	nextPos,
	type Pos,
	progress,
	useFit,
	useKeys,
	useNav,
	usePointer,
} from "./nav";
import { tellPage } from "./page";
import { Frame, SceneView, Stage, StaticFrame, World, worldPos } from "./scene";
import type { TalkDef } from "./types";

/**
 * 動くステージ。前後のシーンも画面の外に組み立てておく「フィルムの帯」で、シーンが変わるとカメラだけが横にパンする。
 * 切り替わる瞬間にシーンを組み立てないので、画像のデコードや Web フォントの読み込みが動きに重ならない。
 * 前のシーンは最後の状態、次のシーンは最初の状態で待たせる (順に送れば、そのまま続きになる)。
 * ブランド枠はパンの外に留まる。
 */
export function LiveStage({ talk, pos }: { talk: TalkDef; pos: Pos }) {
	const i = pos.scene;
	const scene = talk.scenes[i];
	// パンの最中は、出ていくシーンと入ってくるシーンだけを置く。隣のシーンの組み立ては、パンが終わってから行う
	const [settled, setSettled] = useState(true);
	const from = useRef(i);
	const first = useRef(true);
	useEffect(() => {
		first.current = false;
		if (from.current === i) return;
		setSettled(false);
		const ms = ((panT() as { duration?: number }).duration ?? 0) * 1000 + 80;
		const id = setTimeout(() => {
			from.current = i;
			setSettled(true);
		}, ms);
		return () => clearTimeout(id);
	}, [i]);
	const near = settled
		? [i - 1, i, i + 1]
		: [Math.min(from.current, i), Math.max(from.current, i)];
	const strip = [...new Set(near)].filter(
		(k) => k >= 0 && k < talk.scenes.length,
	);
	const wp = worldPos(talk, i, pos.step);
	// fade では、前後のシーンも同じ場所に透明で組み立てておき、その場で入れ替える (world の上でずれて見えないように)
	const fade = talk.cut === "fade";
	return (
		<Stage talk={talk}>
			<World talk={talk} pos={wp}>
				{strip.map((k) => {
					const s = talk.scenes[k];
					const step = k === i ? pos.step : k < i ? s.steps - 1 : 0;
					// 先に組み立てていなかったシーン (一覧から飛んだ・速く送った) は、進む向きから入ってくる
					const initial = first.current
						? false
						: fade
							? { opacity: 0 }
							: { x: k === i ? pos.dir * W : (k - i) * W };
					// 登場の動きは、パンが終わってから始める。出ていくシーンと通り過ぎたシーンは、表示中の姿のまま保つ。
					// 戻るときに入ってくるシーンは、もう登場を済ませているので、パンの最中も表示中の姿のままにする
					const active =
						!settled && k === from.current
							? true
							: k === i
								? settled || pos.dir < 0
								: k < i;
					const animate = fade
						? { opacity: k === i ? 1 : 0 }
						: { x: (k - i) * W };
					return (
						<motion.div
							key={s.id}
							className="pan"
							initial={initial}
							animate={animate}
							transition={panT()}
							aria-hidden={k !== i}
						>
							<SceneView scene={s} step={step} active={active} />
						</motion.div>
					);
				})}
				<Frame
					talk={talk}
					scene={scene}
					index={i}
					step={pos.step}
					at={wp.at}
					total={wp.total}
				/>
			</World>
		</Stage>
	);
}

/** 縮尺をかけても周りのレイアウトが崩れないよう、外枠に縮尺後の大きさを持たせる */
export function Scaled({
	scale,
	w = W,
	h = H,
	children,
}: {
	scale: number;
	w?: number;
	h?: number;
	children: ReactNode;
}) {
	return (
		<div
			style={{
				width: w * scale,
				height: h * scale,
				position: "relative",
				flex: "none",
			}}
		>
			<div
				style={{
					position: "absolute",
					left: 0,
					top: 0,
					transform: `scale(${scale})`,
					transformOrigin: "0 0",
				}}
			>
				{children}
			</div>
		</div>
	);
}

const portrait = () => innerHeight > innerWidth;

export function Player({ talk }: { talk: TalkDef }) {
	const { pos, next, prev, jump } = useNav(talk);
	const [overview, setOverview] = useState(false);
	const [reader, setReader] = useState(portrait);
	const scale = useFit(
		() =>
			reader
				? {
						w: Math.min(innerWidth, 1120) - (portrait() ? 0 : 48),
						h: portrait() ? innerHeight : innerHeight * 0.66,
					}
				: { w: innerWidth, h: innerHeight },
		W,
		H,
	);

	useKeys({
		next,
		prev,
		extra: {
			o: () => setOverview((v) => !v),
			g: () => setOverview((v) => !v),
			Escape: () =>
				overview ? setOverview(false) : tellPage({ type: "stage:close" }),
			n: () => setReader((v) => !v),
			p: () => tellPage({ type: "stage:presenter" }),
			f: () => tellPage({ type: "stage:fullscreen" }),
		},
	});

	const pointer = usePointer(next, prev);
	const scene = talk.scenes[pos.scene];
	const { done, total } = progress(talk, pos);
	return (
		<MotionConfig reducedMotion="user">
			<div className={`player ${reader ? "reader" : "live"}`}>
				<div className="player-stage" {...pointer}>
					<Scaled scale={scale}>
						<LiveStage talk={talk} pos={pos} />
					</Scaled>
				</div>
				{reader && (
					<div className="reader-panel">
						<div className="reader-progress">
							<div style={{ width: `${(done / total) * 100}%` }} />
						</div>
						<div className="reader-nav">
							<button type="button" onClick={prev} aria-label={copy.previous}>
								‹
							</button>
							<span>
								{done} / {total}
							</span>
							<button type="button" onClick={next} aria-label={copy.next}>
								›
							</button>
							<span className="reader-title">{scene.title ?? ""}</span>
							<button
								type="button"
								className="reader-link"
								onClick={() => setOverview(true)}
							>
								{copy.overview}
							</button>
						</div>
						<p className="reader-notes">{scene.notes?.[pos.step] ?? ""}</p>
						<h1 className="reader-talk">
							{talk.title}
							<small>
								{talk.speaker}
								{talk.event ? ` ・ ${talk.event.name}` : ""} ・ {talk.date}
							</small>
						</h1>
					</div>
				)}
				{!reader && PLAY && <div className="live-hint">{copy.keys}</div>}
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

export function Overview({
	talk,
	current,
	onPick,
	onClose,
}: {
	talk: TalkDef;
	current: number;
	onPick: (i: number) => void;
	onClose: () => void;
}) {
	const cols = innerWidth < 700 ? 2 : 4;
	const scale = (Math.min(innerWidth, 1400) - 48 - (cols - 1) * 16) / cols / W;
	return (
		// biome-ignore lint/a11y/noStaticElementInteractions lint/a11y/useKeyWithClickEvents: キーでは Esc で閉じる
		<div className="overview" onClick={onClose}>
			<div
				className="overview-grid"
				style={{ gridTemplateColumns: `repeat(${cols}, auto)` }}
			>
				{talk.scenes.map((s, i) => (
					<button
						type="button"
						key={s.id}
						className={`overview-item ${i === current ? "current" : ""}`}
						onClick={(e) => {
							e.stopPropagation();
							onPick(i);
						}}
					>
						<Scaled scale={scale}>
							<StaticFrame talk={talk} index={i} step={s.steps - 1} />
						</Scaled>
						<span>
							{i + 1}. {s.title ?? s.id}
						</span>
					</button>
				))}
			</div>
		</div>
	);
}

const clock = (sec: number) =>
	`${String(Math.floor(sec / 60)).padStart(2, "0")}:${String(Math.floor(sec % 60)).padStart(2, "0")}`;

interface Start {
	time: number;
	/** 計り始めたときに、予定では何秒まで進んでいるはずか。表紙の話は、計る前に済んでいる */
	planned: number;
}

/** これより小さなずれは知らせない（秒） */
const ON_TIME = 20;

/** 経過時間と、予定とのずれ。0.5 秒ごとに描き直すのはこの部品だけにし、スライドまで描き直さない */
function Timer({
	start,
	plan,
}: {
	start: Start | null;
	plan: ReturnType<typeof planOf>;
}) {
	const [now, setNow] = useState(Date.now());
	useEffect(() => {
		const id = setInterval(() => setNow(Date.now()), 500);
		return () => clearInterval(id);
	}, []);
	const sec = start ? Math.max(0, now - start.time) / 1000 : 0;
	const at = sec + (start?.planned ?? 0);
	const late = plan && start ? at - plan.until : 0;
	const early = plan && start ? plan.from - at : 0;
	return (
		<>
			<span className="presenter-timer">{clock(sec)}</span>
			{plan && <span className="presenter-planned">/ {clock(plan.total)}</span>}
			{Math.max(late, early) >= ON_TIME && (
				<span className="presenter-pace">
					{late > 0
						? fill(copy.late, { time: clock(late) })
						: fill(copy.early, { time: clock(early) })}
				</span>
			)}
		</>
	);
}

/**
 * この状態を話しているはずの時間（秒）。持ち時間を、話すことの長さで分ける。
 * 話す速さは人によって違うので、長さの見積もりそのものは使わない
 */
function planOf(talk: TalkDef, pos: Pos) {
	if (!talk.minutes) return null;
	const lengths = talk.scenes.flatMap((s) =>
		Array.from({ length: s.steps }, (_, i) => talkSeconds(s.notes?.[i] ?? "")),
	);
	const sum = (values: number[]) => values.reduce((n, v) => n + v, 0);
	const all = sum(lengths);
	if (all === 0) return null;
	const total = talk.minutes * 60;
	const { done } = progress(talk, pos);
	return {
		total,
		from: (sum(lengths.slice(0, done - 1)) / all) * total,
		until: (sum(lengths.slice(0, done)) / all) * total,
	};
}

export function Presenter({ talk }: { talk: TalkDef }) {
	const { pos, next, prev } = useNav(talk);
	const plan = useMemo(() => planOf(talk, pos), [talk, pos]);
	const [start, setStart] = useState<Start | null>(null);
	const go = (f: () => void) => () => {
		setStart((s) => s ?? { time: Date.now(), planned: plan?.until ?? 0 });
		f();
	};
	useKeys({
		next: go(next),
		prev: go(prev),
		extra: { r: () => setStart(null) },
	});

	const scale = useFit(
		() => ({ w: innerWidth * 0.6 - 32, h: innerHeight - 120 }),
		W,
		H,
	);
	const small = useFit(
		() => ({ w: innerWidth * 0.4 - 48, h: innerHeight * 0.4 }),
		W,
		H,
	);
	// 次の状態のプレビューは、本番の動きが落ち着いてから作り直す (同じスレッドで描画が競合しないように)
	const target = nextPos(talk, pos);
	const [nx, setNx] = useState(target);
	const key = target ? `${target.scene}/${target.step}` : "end";
	// biome-ignore lint/correctness/useExhaustiveDependencies: target は毎回作り直されるので、中身の key で見る
	useEffect(() => {
		const id = setTimeout(() => setNx(target), 1100);
		return () => clearTimeout(id);
	}, [key]);
	const scene = talk.scenes[pos.scene];
	const { done, total } = progress(talk, pos);

	return (
		<MotionConfig reducedMotion="user">
			<div className="presenter">
				<header>
					<Timer start={start} plan={plan} />
					<span>
						{done} / {total} ・ {scene.title ?? scene.id}
					</span>
					<span className="presenter-help">{copy.resetTimer}</span>
				</header>
				<main>
					{/* biome-ignore lint/a11y/noStaticElementInteractions lint/a11y/useKeyWithClickEvents: キーでは → で進む */}
					<div className="presenter-current" onClick={go(next)}>
						<Scaled scale={scale}>
							<LiveStage talk={talk} pos={pos} />
						</Scaled>
					</div>
					<aside>
						<div className="presenter-label">{copy.upNext}</div>
						{nx ? (
							<Scaled scale={small}>
								<StaticFrame talk={talk} index={nx.scene} step={nx.step} />
							</Scaled>
						) : (
							<div className="presenter-end">{copy.end}</div>
						)}
						<div className="presenter-label">{copy.notes}</div>
						<p className="presenter-notes">{scene.notes?.[pos.step] ?? ""}</p>
					</aside>
				</main>
			</div>
		</MotionConfig>
	);
}
