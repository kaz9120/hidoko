// 隠したつもりのものが、書き出した画像に残らないこと。見た目は tests/e2e でも確かめる。

import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import type { CropEngineHandle } from "~/hooks/use-crop-engine";
import { getCroppedBlob } from "./image-export";
import { paintMosaicRect } from "./mosaic";
import type { RectAnnotation } from "./rect-engine";

const SIZE = 64;

/** 1 画素ごとに違う色の画像 */
function noise(): ImageData {
	const data = new Uint8ClampedArray(SIZE * SIZE * 4);
	for (let i = 0; i < SIZE * SIZE; i++) {
		data.set([(i * 37) % 256, (i * 91) % 256, (i * 53) % 256, 255], i * 4);
	}
	return { data, width: SIZE, height: SIZE } as ImageData;
}

/** 塗った色を画素で覚えておく、canvas の代わり */
class FakeContext {
	pixels = noise();
	fillStyle = "";
	canRead = true;
	drawImage() {}
	getImageData() {
		if (!this.canRead) throw new RangeError("Out of memory");
		return { ...this.pixels, data: this.pixels.data.slice() };
	}
	fillRect(x: number, y: number, w: number, h: number) {
		const color = this.fillStyle.match(/\d+/g)?.map(Number) ?? [];
		for (let py = y; py < y + h; py++) {
			for (let px = x; px < x + w; px++) {
				this.pixels.data.set([...color, 255], (py * SIZE + px) * 4);
			}
		}
	}
}

const original = globalThis.document;
let context: FakeContext;
beforeEach(() => {
	context = new FakeContext();
	Object.assign(globalThis, {
		document: {
			createElement: () => ({
				getContext: () => context,
				toBlob: (done: (blob: Blob) => void) => done(new Blob(["png"])),
			}),
		},
	});
});
afterEach(() => {
	Object.assign(globalThis, { document: original });
});

const engine = {
	getData: () => ({ x: 0, y: 0, width: SIZE, height: SIZE }),
	getSourceImage: () => ({}),
} as unknown as CropEngineHandle;

const mosaic: RectAnnotation = {
	id: "secret",
	kind: "rect",
	style: "mosaic",
	color: "#000000",
	thickness: "sm",
	strokeStyle: "clean",
	seed: 1,
	x: 10,
	y: 12,
	width: 30,
	height: 20,
	createdAt: 0,
	zIndex: 1,
};

describe("モザイク", () => {
	test("囲んだ範囲の画素はすべて塗り替わり、外は変わらない", async () => {
		await getCroppedBlob(engine, { annotations: [mosaic] });
		const before = noise().data;
		const after = context.pixels.data;
		const colors = new Set<string>();
		let changedOutside = 0;
		for (let y = 0; y < SIZE; y++) {
			for (let x = 0; x < SIZE; x++) {
				const i = (y * SIZE + x) * 4;
				const isInside = x >= 10 && x < 40 && y >= 12 && y < 32;
				if (isInside) colors.add(after.slice(i, i + 3).join());
				else if (after[i] !== before[i]) changedOutside++;
			}
		}
		// 600 画素の色が、数えるほどのマスの色だけになる
		expect(colors.size).toBeLessThanOrEqual(20);
		expect(changedOutside).toBe(0);
	});

	test("画素を読めず隠せないときは、そのままの画像を渡さずに失敗する", async () => {
		context.canRead = false;
		await expect(
			getCroppedBlob(engine, { annotations: [mosaic] }),
		).rejects.toThrow();
	});

	test("画像の端や小数の位置でも、縁に 1 画素も残さない", () => {
		for (const rect of [
			{ x: -5, y: -5, width: 20, height: 20 },
			{ x: 50.4, y: 50.6, width: 30, height: 30 },
			{ x: 3.5, y: 3.5, width: 1.2, height: 1.2 },
		]) {
			const target = new FakeContext();
			const source = noise();
			// 塗られたかどうかが分かるように、塗る先を空にしておく
			target.pixels.data.fill(0);
			paintMosaicRect(
				target as never,
				source,
				{ ...rect, cellSize: 7 },
				SIZE,
				SIZE,
			);
			const left = [];
			for (
				let y = Math.max(0, Math.floor(rect.y));
				y < Math.min(SIZE, rect.y + rect.height);
				y++
			) {
				for (
					let x = Math.max(0, Math.floor(rect.x));
					x < Math.min(SIZE, rect.x + rect.width);
					x++
				) {
					if (target.pixels.data[(y * SIZE + x) * 4 + 3] === 0) {
						left.push([x, y]);
					}
				}
			}
			expect(left).toEqual([]);
		}
	});
});
