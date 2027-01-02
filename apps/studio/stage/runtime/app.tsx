import { Component, type ReactNode, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { CONFIG, H, MODE, PLAY, SHOT, setMotionScale, W } from "./config";
import { FramedPlayer } from "./framed";
import { frameTexts, inspect } from "./inspect";
import { useFit } from "./nav";
import { tellPage } from "./page";
import { Player, Presenter, Scaled } from "./player";
import { StaticFrame } from "./scene";
import { Cover, Editing, Strip } from "./studio";
import type { TalkDef } from "./types";
import { keepAssets, Warmup } from "./warmup";
import "./base.css";

declare global {
	interface Window {
		/** 撮影のブラウザ (workers/talks/capture.ts) が読む */
		__stage?: {
			ready: boolean;
			talk: TalkInfo;
			inspect: typeof inspect;
			frameTexts: typeof frameTexts;
		};
	}
}

/** 撮影の準備ができたことを知らせる */
function useReady() {
	useEffect(() => {
		document.fonts.ready.then(() =>
			setTimeout(() => {
				if (window.__stage) window.__stage.ready = true;
			}, 500),
		);
	}, []);
}

function Shots({ talk }: { talk: TalkDef }) {
	useReady();
	const frames =
		SHOT === "all"
			? talk.scenes.flatMap((s, i) =>
					[...Array(s.steps).keys()].map((step) => ({ i, step })),
				)
			: (() => {
					const [id, step] = SHOT.split("/");
					const i = Math.max(
						0,
						talk.scenes.findIndex((s) => s.id === id),
					);
					return [{ i, step: Number(step) || 0 }];
				})();
	return (
		<div className="shots">
			{frames.map(({ i, step }) => (
				<div
					key={`${i}-${step}`}
					className="shot"
					data-frame={`${talk.scenes[i].id}/${step}`}
				>
					<StaticFrame talk={talk} index={i} step={step} />
				</div>
			))}
		</div>
	);
}

/** テーマの見本。一覧で見比べられるように、止めた姿を 2×2 に並べる */
function Sheet({ talk }: { talk: TalkDef }) {
	const scale = useFit(() => ({ w: innerWidth, h: innerHeight }), W * 2, H * 2);
	return (
		<Scaled scale={scale} w={W * 2} h={H * 2}>
			<div className="sheet">
				{talk.scenes.slice(0, 4).map((scene, i) => (
					<StaticFrame
						key={scene.id}
						talk={talk}
						index={i}
						step={scene.steps - 1}
					/>
				))}
			</div>
		</Scaled>
	);
}

/** シーンの中で起きたエラーを、白い画面にせずに見せる */
class Guard extends Component<{
	onError: (error: unknown) => void;
	children: ReactNode;
}> {
	override state = { failed: false };
	static getDerivedStateFromError() {
		return { failed: true };
	}
	override componentDidCatch(error: unknown) {
		queueMicrotask(() => this.props.onError(error));
	}
	override render() {
		return this.state.failed ? null : this.props.children;
	}
}

/** 撮影と、画面を置いているアプリに渡す、発表の情報 */
export const talkInfo = (talk: TalkDef) => ({
	title: talk.title,
	description: talk.description ?? "",
	date: talk.date ?? null,
	event: talk.event?.name ?? null,
	eventTitle: talk.event?.title ?? null,
	speaker: talk.speaker ?? null,
	affiliation: talk.affiliation ?? null,
	scenes: talk.scenes.map((s) => ({
		id: s.id,
		title: s.title ?? s.id,
		steps: s.steps,
		notes: s.notes ?? [],
	})),
});
export type TalkInfo = ReturnType<typeof talkInfo>;

/** assets は、スライドが使う画像と動画の URL */
export function mount(
	talk: TalkDef,
	assets: string[],
	onError: (error: unknown) => void,
) {
	setMotionScale((talk.theme?.motion?.scale ?? 1) * (talk.tempo ?? 1));
	document.title = talk.title;
	document.body.dataset.mode = MODE;
	window.__stage = { ready: false, talk: talkInfo(talk), inspect, frameTexts };
	// 作品の画面が、共有するときに題と日付を伝えるのに使う
	tellPage({ type: "stage:talk", talk: talkInfo(talk) });
	const view =
		MODE === "shot" ? (
			<Shots talk={talk} />
		) : MODE === "sheet" ? (
			<Sheet talk={talk} />
		) : MODE === "cover" ? (
			<Cover talk={talk} />
		) : MODE === "strip" ? (
			<Strip talk={talk} />
		) : MODE === "edit" ? (
			<Editing talk={talk} />
		) : CONFIG.view === "framed" ? (
			<FramedPlayer talk={talk} />
		) : MODE === "presenter" ? (
			<Presenter talk={talk} />
		) : (
			<Player talk={talk} />
		);
	// 話すために開いた画面だけで読む。作品の画面は、AI が書き換えるたびに開き直す
	const isOnStage = PLAY || MODE === "presenter";
	if (isOnStage) keepAssets(assets);
	const root = createRoot(document.getElementById("root") as HTMLElement);
	root.render(
		<Guard
			onError={(error) => {
				root.unmount();
				onError(error);
			}}
		>
			{view}
			{isOnStage && <Warmup talk={talk} />}
		</Guard>,
	);
}
