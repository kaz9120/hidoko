import type { Transition } from "motion/react";
import { CONFIG_ID, type StageConfig } from "../config";

export const W = 1280;
export const H = 720;

const q = new URLSearchParams(location.search);

// 表示モード。URL のクエリで切り替える
//   (なし)        ライブ再生
//   ?presenter    発表者ビュー
//   ?shot=all     検証用。全シーンの全状態を静止画で縦に並べる
//   ?shot=<id>/<n> 検証用。1 状態だけ
//   ?sheet        テーマの見本。はじめの 4 シーンを 1 枚に並べる
//   ?cover        作品の一覧に出す、1 枚目
//   ?strip        作品の画面の、縮小版の並び
//   ?edit         作品の画面の、いま見ているスライド
export type Mode =
	"live" | "presenter" | "shot" | "sheet" | "cover" | "strip" | "edit";
export const MODE: Mode = q.has("presenter")
	? "presenter"
	: q.has("shot")
		? "shot"
		: q.has("sheet")
			? "sheet"
			: q.has("cover")
				? "cover"
				: q.has("strip")
					? "strip"
					: q.has("edit")
						? "edit"
						: "live";
/** 再生のページ (stage/play.ts) の中か。キーの案内を出し、全画面は外に頼む */
export const PLAY = q.has("play");
export const SHOT = q.get("shot") ?? "";

const element = document.getElementById(CONFIG_ID);
export const CONFIG: StageConfig = element?.textContent
	? JSON.parse(element.textContent)
	: { view: "present" };

// 静止画を見せるモードでは、すべての動きを 0 秒にして最終状態だけを描く
export const STATIC = ["shot", "sheet", "cover", "strip"].includes(MODE);

/** 要素の動きの緩急。立ち上がりを鋭くしすぎない (鋭いと「速い」と感じる) */
export const EASE = [0.25, 0.8, 0.35, 1] as const;
/** カメラのパン。物理的なカメラのように、加速してから減速する */
export const PAN_EASE = [0.65, 0, 0.35, 1] as const;

// 動きの時間の倍率。テーマの motion.scale とトークの tempo を掛け合わせる (mount が設定する)
let scale = 1;
export function setMotionScale(s: number) {
	scale = s;
}

// シーンの中で動きの既定値を作る。時間と遅れには倍率がかかる。静止画モードでは 0 秒になる
export const t = (base: Transition = {}): Transition => {
	if (STATIC) return { duration: 0 };
	const b = base as { duration?: number; delay?: number };
	return {
		ease: EASE,
		...base,
		duration: (b.duration ?? 0.75) * scale,
		delay: (b.delay ?? 0) * scale,
	};
};

/** シーン間のパン */
export const panT = (): Transition =>
	STATIC ? { duration: 0 } : { duration: 1.0 * scale, ease: PAN_EASE };
