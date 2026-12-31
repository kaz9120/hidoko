// リンクを貼ったときに出る画像（public/og）を作る。見出しを変えたら作り直す。
//
//   bun --filter note-ogp draw:og

import { join } from "node:path";
import { chromium } from "playwright";
import { getCopy } from "../app/copy";

const logo = await Bun.file(
	Bun.resolveSync(
		"takibi-design-system/assets/logo/mark-dark.svg",
		import.meta.dir,
	),
).text();

const browser = await chromium.launch({
	executablePath: process.env.CHROMIUM_PATH,
});
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
for (const locale of ["ja", "en"] as const) {
	await page.setContent(
		`<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@500&family=LINE+Seed+JP:wght@700&family=Newsreader:opsz,wght@6..72,500&family=Shippori+Mincho:wght@600&display=block">
		<style>
			body { margin: 0; height: 630px; padding: 0 96px; display: flex; flex-direction: column; justify-content: center; gap: 36px;
				background: radial-gradient(ellipse at 50% 110%, #4a2414, transparent 60%) #13110e; color: #f5f1e6; font-family: Inter, "LINE Seed JP"; }
			header { display: flex; align-items: center; gap: 20px; font: 500 40px Inter, "LINE Seed JP"; color: #a8a094 }
			svg { width: 72px; height: 72px }
			h1 { margin: 0; font-family: Newsreader, "Shippori Mincho"; font-size: 84px; font-weight: 600; line-height: 1.25; letter-spacing: -.01em; word-break: keep-all }
		</style>
		<header>${logo}${getCopy(locale).site.name}</header><h1>${getCopy(locale).site.tagline}</h1>`,
		{ waitUntil: "networkidle" },
	);
	await page.evaluate(() => document.fonts.ready);
	await page.screenshot({
		path: join(import.meta.dir, `../public/og/${locale}.png`),
	});
}
await browser.close();
