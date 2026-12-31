// リンクを貼ったときに出る画像（public/og）を作る。文言や二つ名を変えたら作り直す。
//
//   bun --filter quiz draw:og

import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { chromium } from "playwright";
import sharp from "sharp";
import { CHALLENGE_SIZE } from "../app/lib/challenge";
import { TYPE_IDS } from "../app/lib/report";
import { ogImage } from "../app/lib/site";

const OUT = join(import.meta.dir, "../public/og");
const FONTS =
	"https://fonts.googleapis.com/css2?family=Inter:wght@500;700&family=LINE+Seed+JP:wght@400;700&display=swap";

const built = await Bun.build({
	entrypoints: [join(import.meta.dir, "og-page.ts")],
	target: "browser",
	format: "iife",
});
const script = await built.outputs[0].text();

const names = [
	"site",
	"challenge",
	...Array.from({ length: CHALLENGE_SIZE + 1 }, (_, i) => `challenge-${i}`),
	...TYPE_IDS.map((type) => `report-${type}`),
];

await mkdir(join(OUT, "en"), { recursive: true });
const browser = await chromium.launch({
	executablePath: process.env.CHROMIUM_PATH,
});
const page = await browser.newPage();
await page.setContent(`<link rel="stylesheet" href="${FONTS}">`, {
	waitUntil: "networkidle",
});
await page.addScriptTag({ content: script });
for (const locale of ["ja", "en"] as const) {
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
		await sharp(Buffer.from(data, "base64"))
			.jpeg({ quality: 88, mozjpeg: true })
			.toFile(join(import.meta.dir, "../public", ogImage(locale, name)));
	}
}
await browser.close();
console.log(`${names.length * 2}枚を ${OUT} に書き出しました`);
