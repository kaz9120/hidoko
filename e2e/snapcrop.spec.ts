// 画像を開いて、切り抜き、隠し、保存する。保存した画像の画素まで確かめる。

import { readFile } from "node:fs/promises";
import type { Locator, Page } from "@playwright/test";
import { expect, ORIGINS, started, test } from "./fixtures";

const SIZE = { width: 800, height: 600 };

test.use({ viewport: { width: 1280, height: 800 } });

/** 開いたときの動きが終わってからの位置 */
async function settled(target: Locator) {
	await target.evaluate(async (el) => {
		for (let at: Element | null = el; at; at = at.parentElement) {
			await Promise.all(at.getAnimations().map((a) => a.finished));
		}
	});
	const box = await target.boundingBox();
	if (!box) throw new Error("画像が見えない");
	return box;
}

/** 隣り合う画素の色がすべて違う画像を開く */
async function open(page: Page) {
	await page.goto(ORIGINS.snapcrop);
	await started(page);
	const png = await page.evaluate(({ width, height }) => {
		const canvas = document.createElement("canvas");
		Object.assign(canvas, { width, height });
		const ctx = canvas.getContext("2d") as CanvasRenderingContext2D;
		const image = ctx.createImageData(width, height);
		for (let i = 0; i < width * height; i++) {
			image.data.set([(i * 37) % 256, (i * 91) % 256, i % 251, 255], i * 4);
		}
		ctx.putImageData(image, 0, 0);
		return canvas.toDataURL().split(",")[1];
	}, SIZE);
	await page.locator("input[type=file]").setInputFiles({
		name: "secret.png",
		mimeType: "image/png",
		buffer: Buffer.from(png, "base64"),
	});
	const image = page.getByRole("img", { name: "編集中の画像" });
	await expect(image).toBeVisible();
	/** 画像の中の位置から位置まで引く */
	const drag = async (from: [number, number], to: [number, number]) => {
		const box = await settled(image);
		const scale = box.width / SIZE.width;
		const at = ([x, y]: [number, number]) =>
			[box.x + x * scale, box.y + y * scale] as const;
		await page.mouse.move(...at(from));
		await page.mouse.down();
		await page.mouse.move(...at(to), { steps: 5 });
		await page.mouse.up();
	};
	return { drag };
}

/** 保存した画像を読み、画素を調べられるようにする */
async function download(page: Page) {
	const [file] = await Promise.all([
		page.waitForEvent("download"),
		page.getByRole("button", { name: "PNG でダウンロード" }).click(),
	]);
	expect(file.suggestedFilename()).toMatch(/\.png$/);
	const png = (await readFile(await file.path())).toString("base64");
	return page.evaluate(async (data) => {
		const res = await fetch(`data:image/png;base64,${data}`);
		const bitmap = await createImageBitmap(await res.blob());
		const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
		const ctx = canvas.getContext("2d") as OffscreenCanvasRenderingContext2D;
		ctx.drawImage(bitmap, 0, 0);
		const { data: px } = ctx.getImageData(0, 0, bitmap.width, bitmap.height);
		/** 右隣と色が同じ画素の割合。元の画像では 0 になる */
		const flat = (x0: number, y0: number, x1: number, y1: number) => {
			let same = 0;
			for (let y = y0; y < y1; y++) {
				for (let x = x0; x < x1; x++) {
					const i = (y * bitmap.width + x) * 4;
					const isSame = [0, 1, 2].every((c) => px[i + c] === px[i + 4 + c]);
					if (isSame) same++;
				}
			}
			return same / ((x1 - x0) * (y1 - y0));
		};
		/** 開いた画像と色が違う画素の数。隠した範囲（縁の線を含む）の中と外で分ける */
		const changed = { inside: 0, outside: 0 };
		for (let i = 0; i < px.length / 4; i++) {
			const color = [(i * 37) % 256, (i * 91) % 256, i % 251, 255];
			if (color.every((value, c) => px[i * 4 + c] === value)) continue;
			const [x, y] = [i % bitmap.width, Math.floor(i / bitmap.width)];
			const inside = x >= 98 && x <= 302 && y >= 98 && y <= 252;
			changed[inside ? "inside" : "outside"]++;
		}
		return {
			width: bitmap.width,
			height: bitmap.height,
			flat: flat(110, 110, 290, 240),
			changed,
		};
	}, png);
}

test("何もしなければ、開いた画像のまま保存する", async ({ page }) => {
	await open(page);
	expect(await download(page)).toEqual({
		...SIZE,
		flat: 0,
		changed: { inside: 0, outside: 0 },
	});
});

test("モザイクをかけた所は、保存した画像でも読めない", async ({ page }) => {
	const { drag } = await open(page);
	await page.getByRole("button", { name: /^モザイク/ }).click();
	await drag([100, 100], [300, 250]);
	const saved = await download(page);
	expect(saved).toMatchObject(SIZE);
	expect(saved.flat).toBeGreaterThan(0.8);
	expect(saved.changed.outside).toBe(0);
});

test("比率を決めて切り抜くと、その大きさで保存する", async ({ page }) => {
	await open(page);
	await page.getByRole("button", { name: "16:9", exact: true }).click();
	await page.getByRole("button", { name: /^切り抜く/ }).click();
	expect(await download(page)).toMatchObject({ width: 800, height: 450 });
});
