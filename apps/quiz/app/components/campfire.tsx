import { useCallback, useRef } from "react";
import {
	drawFire,
	drawGlow,
	drawGround,
	drawLogs,
	drawSparks,
} from "~/lib/night";
import { type Draw, NightCanvas } from "./night-canvas";

/** 開いて最初に見る火だけ、小さく点いて育つ。画面を移るたびには点け直さない */
let hasLit = false;

/** 根元から下に残す高さ。薪と地面が入る */
export const GROUND = 44;
/** いちばん育った火の高さ。下のボタンと文字より目立たない大きさに留める */
const MAX_HEIGHT = 200;
/** ゆらぎの速さ。落ち着いて見えるように、実際の時間より遅くする */
const PACE = 0.65;

/** 点の集まりで描く焚き火。level（0〜1）を変えると、火がゆっくりその大きさになる */
export function Campfire({
	level,
	className,
}: {
	level: number;
	className?: string;
}) {
	const shown = useRef<number | undefined>(undefined);
	const draw = useCallback<Draw>(
		(c, { width, height, palette }, t, elapsed) => {
			shown.current ??= hasLit ? level : 0;
			hasLit = true;
			shown.current += (level - shown.current) * (1 - Math.exp(-elapsed * 3));
			const lit = shown.current;
			const x = width / 2;
			const y = height - GROUND;
			const full = Math.min(y * 0.8, MAX_HEIGHT);
			const fire = {
				x,
				y: y - 6,
				width: full * 0.4 * (0.55 + 0.45 * lit),
				height: full * lit,
			};
			drawGlow(
				c,
				palette,
				x,
				y,
				Math.min(width / 2, y, 240),
				0.08 + 0.16 * lit,
			);
			drawFire(c, palette, fire, t * PACE);
			if (lit > 0.02) {
				drawSparks(
					c,
					palette,
					{ ...fire, height: Math.min(y, fire.height + 80) },
					Math.round(2 + 4 * lit),
					t * PACE,
				);
			}
			drawGround(c, palette, x, y - 4, width, height);
			drawLogs(c, palette, x, y + 4, lit);
		},
		[level],
	);
	return <NightCanvas animated className={className} draw={draw} />;
}
