import { useCallback, useRef } from "react";
import {
	drawFire,
	drawGlow,
	drawGround,
	drawLogs,
	drawSparks,
} from "~/lib/night";
import { type Draw, NightCanvas } from "./night-canvas";

/** 火の上に置くボタン。Takibi の hover は半透明で、火が透けて文字が読めなくなるので、面で塗る */
export const OVER_FIRE = "hover:not-disabled:bg-surface-overlay";

/** 開いて最初に見る火だけ、小さく点いて育つ。画面を移るたびには点け直さない */
let hasLit = false;

/** 根元から下に残す高さ。薪と地面が入る */
export const GROUND = 44;

/**
 * 点の集まりで描く焚き火。level（0〜1）を変えると、火がゆっくりその大きさになる。
 * grounded を付けると、薪と地面も描く。付けないと、下の縁から火が上がる。
 */
export function Campfire({
	level,
	grounded = false,
	className,
}: {
	level: number;
	grounded?: boolean;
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
			const y = grounded ? height - GROUND : height;
			const full = Math.min(height * 0.88 - (grounded ? GROUND : 0), 380);
			const fire = {
				x,
				y: grounded ? y - 6 : y,
				width: grounded
					? Math.min(130, full * 0.42) * (0.55 + 0.45 * lit)
					: Math.min(200, width * 0.48),
				height: full * lit,
			};
			drawGlow(c, palette, x, y, Math.min(width / 2, y, 320), 0.1 + 0.28 * lit);
			drawFire(c, palette, fire, t);
			if (lit > 0.02) {
				drawSparks(
					c,
					palette,
					{ ...fire, height: Math.min(height, fire.height + 160) },
					Math.round(4 + 12 * lit),
					t,
				);
			}
			if (grounded) {
				drawGround(c, palette, x, y - 4, width, height);
				drawLogs(c, palette, x, y + 4, lit);
			}
		},
		[grounded, level],
	);
	return <NightCanvas animated className={className} draw={draw} />;
}
