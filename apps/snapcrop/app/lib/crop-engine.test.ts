// 枠をどう動かしても、画像の外や大きさのない範囲を切り抜かないこと。

import { describe, expect, test } from "bun:test";
import {
	type CropRect,
	MIN_CROP_SIZE,
	moveRect,
	type ResizeHandle,
	resizeRect,
} from "./crop-engine";

const IMG = { naturalWidth: 400, naturalHeight: 300 };
const START = { x: 100, y: 80, width: 200, height: 100 };
const HANDLES: ResizeHandle[] = ["n", "s", "e", "w", "ne", "nw", "se", "sw"];
// 少しだけ、最小まで縮める、反対側まで裏返す、画像の外まで引っ張る
const MOVES = [-1000, -230, -60, -7, 0, 7, 60, 230, 1000];

const right = (r: CropRect) => r.x + r.width;
const bottom = (r: CropRect) => r.y + r.height;
const isInside = (r: CropRect, img: typeof IMG) =>
	r.x >= 0 &&
	r.y >= 0 &&
	r.width > 0 &&
	r.height > 0 &&
	right(r) <= img.naturalWidth + 1e-6 &&
	bottom(r) <= img.naturalHeight + 1e-6;

describe.each(HANDLES)("つまみ %s", (handle) => {
	test.each([null, 1, 16 / 9, 9 / 16])(
		"比率 %p で引いても、画像の中で最小の大きさを保つ",
		(aspectRatio) => {
			for (const dx of MOVES) {
				for (const dy of MOVES) {
					const next = resizeRect(
						START,
						handle,
						{ dx, dy },
						{ aspectRatio, img: IMG, minSize: MIN_CROP_SIZE },
					);
					expect([dx, dy, next, isInside(next, IMG)]).toEqual([
						dx,
						dy,
						next,
						true,
					]);
					expect(next.width).toBeGreaterThanOrEqual(MIN_CROP_SIZE - 1e-6);
					expect(next.height).toBeGreaterThanOrEqual(MIN_CROP_SIZE - 1e-6);
				}
			}
		},
	);

	test("つまんでいない辺は動かない", () => {
		for (const dx of MOVES) {
			for (const dy of MOVES) {
				const next = resizeRect(
					START,
					handle,
					{ dx, dy },
					{ aspectRatio: null, img: IMG, minSize: MIN_CROP_SIZE },
				);
				if (!handle.includes("w")) expect(next.x).toBe(START.x);
				if (!handle.includes("e")) expect(right(next)).toBe(right(START));
				if (!handle.includes("n")) expect(next.y).toBe(START.y);
				if (!handle.includes("s")) expect(bottom(next)).toBe(bottom(START));
			}
		}
	});
});

test("決めた比率は、どう引いても崩れない", () => {
	for (const handle of HANDLES) {
		for (const aspectRatio of [1, 2, 16 / 9, 9 / 16]) {
			for (const dx of MOVES) {
				for (const dy of MOVES) {
					const next = resizeRect(
						START,
						handle,
						{ dx, dy },
						{ aspectRatio, img: IMG, minSize: MIN_CROP_SIZE },
					);
					expect(next.width / next.height).toBeCloseTo(aspectRatio);
				}
			}
		}
	}
});

test("枠を動かしても、大きさは変わらず画像の外に出ない", () => {
	for (const dx of MOVES) {
		for (const dy of MOVES) {
			const next = moveRect(START, { dx, dy }, IMG);
			expect(isInside(next, IMG)).toBe(true);
			expect([next.width, next.height]).toEqual([START.width, START.height]);
		}
	}
	expect(moveRect(START, { dx: 5, dy: -5 }, IMG)).toMatchObject({
		x: 105,
		y: 75,
	});
});

test("最小の大きさより小さい画像でも、はみ出さない", () => {
	const img = { naturalWidth: 30, naturalHeight: 20 };
	const all = { x: 0, y: 0, width: 30, height: 20 };
	for (const handle of HANDLES) {
		const next = resizeRect(
			all,
			handle,
			{ dx: 9, dy: -9 },
			{ aspectRatio: null, img, minSize: MIN_CROP_SIZE },
		);
		expect(isInside(next, img)).toBe(true);
	}
});
