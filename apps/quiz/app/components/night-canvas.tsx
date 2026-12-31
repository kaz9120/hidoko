import { useEffect, useRef } from "react";
import { type Palette, readPalette } from "~/lib/night";

export type Draw = (
	c: CanvasRenderingContext2D,
	view: { width: number; height: number; palette: Palette },
	/** 秒 */
	t: number,
	/** 前に描いてからの秒。止めた絵では Infinity */
	elapsed: number,
) => void;

/** 1 秒に描く回数。ゆらぎが分かれば足りるので、電池を使わないように抑える */
const FPS = 20;
/** 動かさないときに描く、形のよい瞬間 */
const STILL = 4.2;

/**
 * 飾りの絵を描く面。大きさと夜・昼が変わったら描き直す。
 * animated でも、動きを減らす設定の人には止めた絵を出し、見えていない間は描かない。
 */
export function NightCanvas({
	draw,
	animated = false,
	className,
}: {
	/** 変わると描き直すので、useCallback で包む */
	draw: Draw;
	animated?: boolean;
	className?: string;
}) {
	const ref = useRef<HTMLCanvasElement>(null);

	useEffect(() => {
		const canvas = ref.current;
		const c = canvas?.getContext("2d");
		if (!canvas || !c) return;
		const reduced = matchMedia("(prefers-reduced-motion: reduce)");
		let palette = readPalette();
		let frame = 0;
		let last = 0;
		let isVisible = true;

		const paint = (t: number, elapsed: number) => {
			const width = canvas.clientWidth;
			const height = canvas.clientHeight;
			// 動く絵は、点がくっきり見える範囲で粗くして、描く負担を減らす
			const scale = Math.min(animated ? 1.5 : 2, devicePixelRatio);
			const w = Math.round(width * scale);
			const h = Math.round(height * scale);
			if (canvas.width !== w || canvas.height !== h) {
				canvas.width = w;
				canvas.height = h;
			}
			c.setTransform(scale, 0, 0, scale, 0, 0);
			c.clearRect(0, 0, width, height);
			if (width > 0 && height > 0) {
				draw(c, { width, height, palette }, t, elapsed);
			}
		};
		const loop = (ms: number) => {
			frame = requestAnimationFrame(loop);
			const elapsed = (ms - last) / 1000;
			if (elapsed < 1 / FPS - 0.004) return;
			last = ms;
			paint(ms / 1000, Math.min(elapsed, 0.1));
		};
		const restart = () => {
			cancelAnimationFrame(frame);
			if (!animated || reduced.matches) paint(STILL, Number.POSITIVE_INFINITY);
			else if (isVisible && !document.hidden) loop(performance.now());
		};

		const resized = new ResizeObserver(restart);
		resized.observe(canvas);
		const seen = new IntersectionObserver(([entry]) => {
			if (entry.isIntersecting === isVisible) return;
			isVisible = entry.isIntersecting;
			restart();
		});
		seen.observe(canvas);
		const themed = new MutationObserver(() => {
			palette = readPalette();
			restart();
		});
		themed.observe(document.documentElement, {
			attributeFilter: ["data-theme"],
		});
		reduced.addEventListener("change", restart);
		document.addEventListener("visibilitychange", restart);
		restart();
		return () => {
			cancelAnimationFrame(frame);
			resized.disconnect();
			seen.disconnect();
			themed.disconnect();
			reduced.removeEventListener("change", restart);
			document.removeEventListener("visibilitychange", restart);
		};
	}, [draw, animated]);

	return (
		// biome-ignore lint/a11y/noAriaHiddenOnFocusable: 飾りの絵で、フォーカスは受けない
		<canvas
			aria-hidden="true"
			className={`pointer-events-none absolute ${className ?? ""}`}
			ref={ref}
		/>
	);
}
