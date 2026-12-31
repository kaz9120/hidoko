// リンクを貼ったときに出る画像（public/og）を作る。文言や二つ名を変えたら作り直す。
//
//   bun --filter quiz draw:og

import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { chromium } from "playwright";
import sharp from "sharp";
import { CHALLENGE_SIZE } from "../app/lib/challenge";
import { TYPE_IDS } from "../app/lib/report";
import { ogDir, ogImage } from "../app/lib/site";
import { encodePng } from "../workers/png";

const PUBLIC = join(import.meta.dir, "../public");
const FONTS =
	"https://fonts.googleapis.com/css2?family=Inter:wght@500;700&family=LINE+Seed+JP:wght@400;700&display=swap";

const built = await Bun.build({
	entrypoints: [join(import.meta.dir, "og-page.ts")],
	target: "browser",
	format: "iife",
});
const script = await built.outputs[0].text();

/** 使ってよい色の数。残りは、Worker が重ねる色のために空けておく */
const MAX_COLORS = 144;

/**
 * よく使われている色から順に選び、残りの色はいちばん近いもので代える。
 * 背景のぼかしは縞が目立つので細かく、文字のふちの明るい色は粗く選ぶ。
 */
function indexColors(rgb: Uint8Array) {
	const counts = new Map<number, number>();
	const colorAt = (i: number) =>
		(rgb[i] << 16) | (rgb[i + 1] << 8) | rgb[i + 2];
	for (let i = 0; i < rgb.length; i += 3) {
		counts.set(colorAt(i), (counts.get(colorAt(i)) ?? 0) + 1);
	}
	const colors = [...counts].sort((a, b) => b[1] - a[1]).map(([c]) => c);
	const distance = (a: number, b: number) =>
		[16, 8, 0].reduce(
			(sum, n) => sum + (((a >> n) & 255) - ((b >> n) & 255)) ** 2,
			0,
		);
	let palette: number[] = [];
	for (let near = 0; near === 0 || palette.length > MAX_COLORS; near++) {
		palette = [];
		for (const c of colors) {
			const bright = Math.max(c >> 16, (c >> 8) & 255, c & 255) / 64;
			if (palette.every((p) => distance(p, c) > near * bright ** 3)) {
				palette.push(c);
			}
			if (palette.length > MAX_COLORS) break;
		}
	}
	const index = new Map(
		colors.map((c) => {
			const far = palette.map((p) => distance(p, c));
			return [c, far.indexOf(Math.min(...far))];
		}),
	);
	return {
		pixels: Uint8Array.from({ length: rgb.length / 3 }, (_, i) =>
			Number(index.get(colorAt(i * 3))),
		),
		palette: Uint8Array.from(
			palette.flatMap((c) => [c >> 16, (c >> 8) & 255, c & 255]),
		),
	};
}

const names = [
	"site",
	"challenge",
	...Array.from({ length: CHALLENGE_SIZE + 1 }, (_, i) => `challenge-${i}`),
	// 通知表は、Worker が評価と数字を重ねて仕上げる
	"report/parts",
	...TYPE_IDS.map((type) => `report/${type}`),
];

const browser = await chromium.launch({
	executablePath: process.env.CHROMIUM_PATH,
});
const page = await browser.newPage();
await page.setContent(`<link rel="stylesheet" href="${FONTS}">`, {
	waitUntil: "networkidle",
});
await page.addScriptTag({ content: script });
for (const locale of ["ja", "en"] as const) {
	await mkdir(join(PUBLIC, ogDir(locale), "report"), { recursive: true });
	for (const name of names) {
		const data = await page.evaluate(
			([locale, name]) =>
				(
					globalThis as unknown as {
						drawOg(locale: string, name: string): Promise<string>;
					}
				).drawOg(locale, name),
			[locale, name],
		);
		const image = sharp(Buffer.from(data, "base64"));
		if (name.startsWith("report/")) {
			const file = join(PUBLIC, `${ogDir(locale)}${name}.png`);
			const { data: rgb, info } = await image
				.removeAlpha()
				.raw()
				.toBuffer({ resolveWithObject: true });
			const { width, height } = info;
			const bitmap =
				name === "report/parts"
					? { pixels: rgb.filter((_, i) => i % 3 === 0) }
					: indexColors(rgb);
			await Bun.write(file, await encodePng({ width, height, ...bitmap }));
			continue;
		}
		await image
			.jpeg({ quality: 88, mozjpeg: true })
			.toFile(join(PUBLIC, ogImage(locale, name)));
	}
}
await browser.close();
console.log(`${names.length * 2}枚を public/og に書き出しました`);
