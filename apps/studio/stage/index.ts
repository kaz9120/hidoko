// シーンを書くための入口。作品からは '@hokuchi/stage' として読む。説明は workers/talks/reference.txt

export { Connect, DrawPath, Flow, route } from "./kit/connect";
export { CountUp, Headline, Morph, Reveal, Swap } from "./kit/motion";
export { EASE, H, STATIC, t, W } from "./runtime/config";
export {
	pick,
	useActive,
	useStep,
	useTalk,
	useWorld,
	type WorldPos,
} from "./runtime/scene";
export {
	defineScene,
	defineTalk,
	type FrameProps,
	type SceneDef,
	type TalkDef,
	type Theme,
} from "./runtime/types";
