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
/** 1 回に返す一覧の合計（base64 の文字数）。1MB を超える答えを受け取れないアシスタントがある */
const SHEETS_MAX = 900_000;
/** 遷移の始まりから撮るまでの時間（ミリ秒） */
export const MOTION_TIMES = [0, 150, 300, 500, 800, 1400];

/** 作品のコードが動かなかった。文は AI にそのまま返す */
export class DeckError extends Error {}

export interface Frame {
	name: string;
	/** base64 */
	image: string;
}

interface Sheet {
	/** number は、全体で何枚目か。1 から */
	frames: { number: number; name: string }[];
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
	/** 12 状態ずつ並べた画像。大きくなりすぎるときは途中で止め、続きの状態を next で返す */
	sheets(from?: string): Promise<{ sheets: Sheet[]; next: string | null }>;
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

/**
 * 開くページには、ほかの人が書いたテーマのコードも入りうる。本人が見ていない間に中身を
 * 外へ送らせないように、スライドが使うものだけを通し、別のページへも移らせない
 */
export async function keepInside(page: Page, env: Env, url: string) {
	const allowed = [
		`${env.PUBLIC_ORIGIN}/_deck/`,
		`${env.PUBLIC_ORIGIN}/_stage/`,
		`${env.SLIDES_ORIGIN}/_a/`,
		"https://fonts.googleapis.com/",
		"https://fonts.gstatic.com/",
		"data:",
		"blob:",
	];
	await page.setRequestInterception(true);
	page.on("request", (request) => {
		const to = request.url();
		const ok = request.isNavigationRequest()
			? to.startsWith(url)
			: allowed.some((prefix) => to.startsWith(prefix));
		// 閉じたあとに届いたものは、答えられなくてよい
		(ok ? request.continue() : request.abort()).catch(() => {});
	});
}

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
		await keepInside(page, env, url);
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
			async sheets(from) {
				const start = from === undefined ? 0 : names.indexOf(from);
				if (start < 0) throw new DeckError(`There is no frame "${from}".`);
				await evaluate(
					page,
					`document.querySelector('.shots').style.gridTemplateColumns = 'repeat(${SHEET_COLUMNS}, ${WIDTH}px)'`,
				);
				const size = SHEET_COLUMNS * SHEET_ROWS;
				const sheets: Sheet[] = [];
				let total = 0;
				// 行の途中からは撮れないので、from のある行の頭から撮る
				const first = start - (start % SHEET_COLUMNS);
				for (let i = first; i < names.length; i += size) {
					const frames = names
						.slice(i, i + size)
						.map((name, j) => ({ number: i + j + 1, name }));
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
					total += image.length;
					if (sheets.length > 0 && total > SHEETS_MAX) {
						return { sheets, next: names[i] ?? null };
					}
					sheets.push({ frames, image });
				}
				return { sheets, next: null };
			},
			async motion(frame) {
				const before = names[names.indexOf(frame) - 1];
				if (!before) {
					throw new DeckError(`"${frame}" has no state before it.`);
				}
				const live = await browser.newPage();
				await live.setViewport({ width: WIDTH, height: HEIGHT });
				await keepInside(live, env, url);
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
