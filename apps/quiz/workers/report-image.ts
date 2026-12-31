// 通知表のリンクを貼ったときに出る画像。
// 作り置きの画像（二つ名、教科名、目盛り）に、評価のグラフと数字だけをここで重ねる。

import type { Report } from "../app/lib/report";
import {
	gradePoints,
	MARGIN,
	NUMERALS,
	numeralCells,
	numeralWidth,
	RADAR,
	ROW,
	STATS,
	statRows,
} from "../app/lib/report-layout";
import { type Bitmap, decodePng, encodePng } from "./png";

type Color = readonly [number, number, number];
interface Point {
	x: number;
	y: number;
}

// app/lib/share-image.ts の COLOR と同じ色
const BRAND: Color = [0xf4, 0x7d, 0x3a];
const STRONG: Color = [0xf5, 0xf1, 0xe6];
const MUTED: Color = [0xa8, 0xa0, 0x94];

/** 濃さを丸める段階。粗くして色の数を抑えても、ふちはなめらかに見える */
const LEVELS = 16;
/** 色の差がこれより小さければ、同じ色とみなす（赤、緑、青の差の 2 乗の和） */
const NEAR = 12;

/** 作り置きの画像に色を重ねる。色が 256 を超えたら、いちばん近い色で代える */
class Canvas {
	private palette: number[];
	private mixed = new Map<Color, Int16Array>();

	constructor(private base: Bitmap) {
		if (!base.palette) throw new Error("色の表がない画像");
		this.palette = [...base.palette];
	}

	/** ink を alpha（0〜1）の濃さで重ねる */
	blend(x: number, y: number, ink: Color, alpha: number) {
		const level = Math.round(alpha * LEVELS);
		if (level === 0) return;
		let mixed = this.mixed.get(ink);
		if (!mixed) {
			mixed = new Int16Array(256 * (LEVELS + 1)).fill(-1);
			this.mixed.set(ink, mixed);
		}
		const { pixels, width } = this.base;
		const at = y * width + x;
		const key = pixels[at] * (LEVELS + 1) + level;
		if (mixed[key] < 0) mixed[key] = this.mix(pixels[at], ink, level);
		pixels[at] = mixed[key];
	}

	/** 混ぜた色の番号。なければ足す */
	private mix(under: number, ink: Color, level: number): number {
		const { palette } = this;
		const color = ink.map((value, n) => {
			const from = palette[under * 3 + n];
			return Math.round(from + ((value - from) * level) / LEVELS);
		});
		let best = 0;
		let distance = Number.POSITIVE_INFINITY;
		for (let i = 0; i < palette.length; i += 3) {
			const d =
				(palette[i] - color[0]) ** 2 +
				(palette[i + 1] - color[1]) ** 2 +
				(palette[i + 2] - color[2]) ** 2;
			if (d < distance) [best, distance] = [i / 3, d];
		}
		if (distance <= NEAR || palette.length === 256 * 3) return best;
		palette.push(...color);
		return palette.length / 3 - 1;
	}

	/** 白黒の部品の一部を、濃さとして重ねる */
	stamp(
		parts: Bitmap,
		from: { x: number; y: number; width: number; height: number },
		to: Point,
		ink: Color,
	) {
		for (let y = 0; y < from.height; y++) {
			const row = (from.y + y) * parts.width + from.x;
			for (let x = 0; x < from.width; x++) {
				const value = parts.pixels[row + x];
				if (value) this.blend(to.x + x, to.y + y, ink, value / 255);
			}
		}
	}

	toBitmap = (): Bitmap => ({
		...this.base,
		palette: new Uint8Array(this.palette),
	});
}

/** グラフの範囲だけの、塗りの濃さ（0〜1） */
class Mask {
	readonly size = Math.ceil((RADAR.radius + RADAR.dot) * 2) + 4;
	readonly left = Math.round(RADAR.x - this.size / 2);
	readonly top = Math.round(RADAR.y - this.size / 2);
	readonly values = new Float32Array(this.size * this.size);

	/** 線分 a-b から半径 radius までを塗る。a と b が同じなら円になる */
	capsule(a: Point, b: Point, radius: number) {
		const dx = b.x - a.x;
		const dy = b.y - a.y;
		const length = dx * dx + dy * dy || 1;
		const pad = radius + 1;
		const [x0, x1] = this.range(this.left, a.x, b.x, pad);
		const [y0, y1] = this.range(this.top, a.y, b.y, pad);
		for (let row = y0; row <= y1; row++) {
			for (let column = x0; column <= x1; column++) {
				const x = this.left + column + 0.5 - a.x;
				const y = this.top + row + 0.5 - a.y;
				const t = Math.max(0, Math.min(1, (x * dx + y * dy) / length));
				const far = Math.hypot(x - t * dx, y - t * dy);
				const at = row * this.size + column;
				const value = Math.min(1, radius + 0.5 - far);
				if (value > this.values[at]) this.values[at] = value;
			}
		}
	}

	private range(origin: number, a: number, b: number, pad: number) {
		return [
			Math.max(0, Math.floor(Math.min(a, b) - pad - origin)),
			Math.min(this.size - 1, Math.ceil(Math.max(a, b) + pad - origin)),
		];
	}

	/** 多角形の内側を塗る。ふちは上から線を重ねるので、なめらかにしない */
	polygon(points: Point[], value: number) {
		for (let row = 0; row < this.size; row++) {
			const y = this.top + row + 0.5;
			const cuts = points
				.flatMap((a, i) => {
					const b = points[(i + 1) % points.length];
					return a.y <= y === b.y <= y
						? []
						: [a.x + ((y - a.y) / (b.y - a.y)) * (b.x - a.x)];
				})
				.sort((a, b) => a - b);
			for (let i = 0; i + 1 < cuts.length; i += 2) {
				const from = Math.ceil(cuts[i] - 0.5 - this.left);
				const to = Math.floor(cuts[i + 1] - 0.5 - this.left);
				this.values.fill(
					value,
					row * this.size + from,
					row * this.size + to + 1,
				);
			}
		}
	}
}

/**
 * base は二つ名ごとの画像、parts は見出しと数字の部品（どちらも share-image.ts の canvas で描いたもの）。
 */
export async function drawReportImage(
	report: Report,
	base: Uint8Array,
	parts: Uint8Array,
): Promise<Blob> {
	const canvas = new Canvas(await decodePng(base));
	const sheet = await decodePng(parts);

	// 色の表が埋まる前に、広く塗るグラフから描く
	const points = gradePoints(report.grades);
	const mask = new Mask();
	mask.polygon(points, RADAR.fill);
	points.forEach((a, i) => {
		mask.capsule(a, points[(i + 1) % points.length], RADAR.line / 2);
		mask.capsule(a, a, RADAR.dot);
	});
	for (let y = 0; y < mask.size; y++) {
		for (let x = 0; x < mask.size; x++) {
			const alpha = mask.values[y * mask.size + x];
			if (alpha > 0) canvas.blend(mask.left + x, mask.top + y, BRAND, alpha);
		}
	}

	for (const { index, value } of statRows(report)) {
		const y = ROW.top + ROW.height * index;
		const { width, height } = ROW;
		const label = { x: 0, y: height * index, width, height };
		canvas.stamp(sheet, label, { x: MARGIN, y }, MUTED);
		for (const { char, x } of numeralCells(value)) {
			const before = [...NUMERALS.slice(0, NUMERALS.indexOf(char))];
			const cell = {
				x: before.reduce((sum, c) => sum + numeralWidth(c), 0),
				y: height * STATS.length,
				width: numeralWidth(char),
				height,
			};
			canvas.stamp(sheet, cell, { x, y }, index ? STRONG : BRAND);
		}
	}
	return encodePng(canvas.toBitmap());
}
