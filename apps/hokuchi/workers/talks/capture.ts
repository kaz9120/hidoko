// スライドをブラウザで開いて、撮る、検査する、PDF にする。

import puppeteer, { type Page } from "@cloudflare/puppeteer";
import type { TalkInfo } from "../../stage/runtime/app";
import type { Issue } from "../../stage/runtime/inspect";
import type { Env } from "../types";

const WIDTH = 1280;
const HEIGHT = 720;
const TIMEOUT = 30_000;
const SHEET_COLUMNS = 3;
const SHEET_ROWS = 4;
/** 遷移の始まりから撮るまでの時間（ミリ秒） */
export const MOTION_TIMES = [0, 150, 300, 500, 800, 1400];

/** 作品のコードが動かなかった。文は AI にそのまま返す */
export class DeckError extends Error {}

export interface Frame {
	name: string;
	/** base64 */
	image: string;
}

/** ブラウザで開いたスライド。テストでは偽物に替える */
export interface Shots {
	talk: TalkInfo;
	errors: string[];
	issues(): Promise<Issue[]>;
	texts(): Promise<{ frame: string; lines: string[] }[]>;
	/** 1 状態ずつの画像 */
	shoot(frame: string, type: "png" | "jpeg"): Promise<string>;
	/** 12 状態ずつ並べた画像 */
	sheets(): Promise<{ frames: string[]; image: string }[]>;
	/** 1 つ前の状態から進むときの動き */
	motion(frame: string): Promise<string[]>;
	pdf(): Promise<Uint8Array>;
}

export const frameNames = (talk: TalkInfo) =>
	talk.scenes.flatMap((s) =>
		Array.from({ length: s.steps }, (_, step) => `${s.id}/${step}`),
	);

// ページの中で動かすものは文字列で書く。関数で渡すと、ビルドが足した名前の処理がページにはなくて落ちる
const evaluate = <T>(page: Page, code: string) =>
	page.evaluate(code) as Promise<T>;

const PAINTED =
	"new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))";

async function open(page: Page, url: string) {
	// 書体の CSS が遅れると、宣言の前に「準備完了」になってしまうので、通信が落ち着くのを待つ
	await page.goto(url, { waitUntil: "networkidle0", timeout: TIMEOUT });
	await page.waitForFunction(
		"document.querySelector('.stage-error') || (window.__stage && document.querySelector('.stage'))",
		{ timeout: TIMEOUT },
	);
	const failure = await evaluate<string | null>(
		page,
		"document.querySelector('.stage-error')?.textContent ?? null",
	);
	if (failure) throw new DeckError(failure);
	await evaluate(page, "document.fonts.ready.then(() => true)");
}

export async function withShots<T>(
	env: Env,
	url: string,
	use: (shots: Shots) => Promise<T>,
): Promise<T> {
	const browser = await puppeteer.launch(
		env.BROWSER as unknown as Parameters<typeof puppeteer.launch>[0],
	);
	try {
		const page = await browser.newPage();
		await page.setViewport({ width: WIDTH, height: HEIGHT });
		const errors: string[] = [];
		page.on("pageerror", (err) => errors.push(String(err)));
		await open(page, `${url}?shot=all`);
		await page.waitForFunction("window.__stage.ready", { timeout: TIMEOUT });
		const talk = await evaluate<TalkInfo>(page, "window.__stage.talk");
		const names = frameNames(talk);

		return await use({
			talk,
			errors,
			issues: () => evaluate(page, "window.__stage.inspect()"),
			texts: () => evaluate(page, "window.__stage.frameTexts()"),
			async shoot(frame, type) {
				const element = await page.$(`[data-frame="${frame}"]`);
				if (!element) throw new DeckError(`There is no frame "${frame}".`);
				// 画面から遠い状態は、ぼかしなどがまだ描かれていないことがある
				await element.scrollIntoView();
				await evaluate(page, PAINTED);
				return element.screenshot({
					type,
					encoding: "base64",
					...(type === "jpeg" ? { quality: 80 } : {}),
				}) as Promise<string>;
			},
			async sheets() {
				await evaluate(
					page,
					`document.querySelector('.shots').style.gridTemplateColumns = 'repeat(${SHEET_COLUMNS}, ${WIDTH}px)'`,
				);
				const size = SHEET_COLUMNS * SHEET_ROWS;
				const sheets: { frames: string[]; image: string }[] = [];
				for (let i = 0; i < names.length; i += size) {
					const frames = names.slice(i, i + size);
					const rows = Math.ceil(frames.length / SHEET_COLUMNS);
					const image = (await page.screenshot({
						type: "jpeg",
						quality: 75,
						encoding: "base64",
						captureBeyondViewport: true,
						clip: {
							x: 0,
							y: (i / SHEET_COLUMNS) * HEIGHT,
							width: WIDTH * SHEET_COLUMNS,
							height: HEIGHT * rows,
							scale: 0.4,
						},
					})) as string;
					sheets.push({ frames, image });
				}
				return sheets;
			},
			async motion(frame) {
				const before = names[names.indexOf(frame) - 1];
				if (!before) {
					throw new DeckError(`"${frame}" has no state before it.`);
				}
				const live = await browser.newPage();
				await live.setViewport({ width: WIDTH, height: HEIGHT });
				await open(live, `${url}#/${before}`);
				await sleep(1000);
				await live.keyboard.press("ArrowRight");
				const start = Date.now();
				const images: string[] = [];
				for (const at of MOTION_TIMES) {
					await sleep(at - (Date.now() - start));
					images.push(
						(await live.screenshot({
							type: "jpeg",
							quality: 60,
							encoding: "base64",
							clip: { x: 0, y: 0, width: WIDTH, height: HEIGHT, scale: 0.5 },
						})) as string,
					);
				}
				await live.close();
				return images;
			},
			async pdf() {
				await page.emulateMediaType("print");
				return page.pdf({
					width: `${WIDTH}px`,
					height: `${HEIGHT}px`,
					printBackground: true,
					preferCSSPageSize: true,
				});
			},
		});
	} finally {
		await browser.close();
	}
}

const sleep = (ms: number) =>
	new Promise((resolve) => setTimeout(resolve, Math.max(0, ms)));
