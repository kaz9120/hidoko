/**
 * 作業中の Storybook と main の Storybook を同じ環境で撮り、見た目の変わった story を並べる。
 *
 * 依存や Takibi の更新、共通部品の変更のように、変えていない画面まで動きうるときに使う。
 * CI では動かさない。
 *
 * 使い方: bun run vrt [比べる相手の commit やブランチ]（既定は origin/main との分岐点）
 * 結果は .vrt/ に、変わった story ごとに before / after / diff の PNG で残る。
 */
import { mkdir, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve, sep } from "node:path";
import { $ } from "bun";
import pixelmatch from "pixelmatch";
import { type Browser, chromium } from "playwright";
import { PNG } from "pngjs";

const VIEWPORT = { width: 1280, height: 800 };
/** 文字のふちの描画の揺れは 5 ピクセルほど出るので、これ以下は差分としない */
const NOISE_PIXELS = 6;
const PAGES = 6;
/** 今日の日付を出す story が、日をまたいでも変わらないようにする */
const NOW = Date.parse("2026-01-15T12:00:00+09:00");
const FREEZE_CSS =
	"*, *::before, *::after { animation: none !important; transition: none !important; caret-color: transparent !important; }";

const root = join(import.meta.dir, "../../..");
const out = join(root, ".vrt");

type Shot = { png: Buffer } | { error: string };

async function build(dir: string) {
	await $`bun install --frozen-lockfile`.cwd(dir).quiet();
	await $`bun --filter hidoko-storybook build`.cwd(dir).quiet();
	return join(dir, "apps/storybook/storybook-static");
}

async function shoot(browser: Browser, dir: string) {
	const server = Bun.serve({
		// 同じネットワークのほかの端末からは見えないようにする
		hostname: "127.0.0.1",
		port: 0,
		async fetch(req) {
			const path = decodeURIComponent(new URL(req.url).pathname);
			const target = resolve(dir, `.${path}`);
			const file = Bun.file(target);
			return target.startsWith(dir + sep) && (await file.exists())
				? new Response(file)
				: new Response(null, { status: 404 });
		},
	});
	const index = await Bun.file(join(dir, "index.json")).json();
	const ids = Object.values<{ id: string; type: string }>(index.entries)
		.filter((entry) => entry.type === "story")
		.map((entry) => entry.id);
	const shots = new Map<string, Shot>();

	async function worker() {
		const context = await browser.newContext({
			viewport: VIEWPORT,
			reducedMotion: "reduce",
		});
		await context.addInitScript((now) => {
			const RealDate = Date;
			window.Date = class extends RealDate {
				constructor(...args: unknown[]) {
					super(...((args.length ? args : [now]) as [number]));
				}
				static override now() {
					return now;
				}
			} as DateConstructor;
		}, NOW);
		for (let id = ids.shift(); id; id = ids.shift()) {
			const page = await context.newPage();
			try {
				await page.goto(
					`${server.url}iframe.html?id=${encodeURIComponent(id)}&viewMode=story`,
					{ waitUntil: "networkidle" },
				);
				// play で画像ができるのを待つ story もあるので、表示ではなく終わりを待つ。
				// 終わりの知らせは失敗しても「success」で届くので、失敗は別に見る
				const result = await page.waitForFunction(() => {
					const { __STORYBOOK_ADDONS_CHANNEL__: channel } =
						window as unknown as {
							__STORYBOOK_ADDONS_CHANNEL__?: {
								last(event: string): [{ message?: string }] | undefined;
							};
						};
					if (/sb-show-(errordisplay|nopreview)/.test(document.body.className))
						return {
							error:
								document.querySelector("#error-message")?.textContent ||
								"story を表示できない",
						};
					const threw = channel?.last("playFunctionThrewException");
					if (threw) return { error: `play: ${threw[0].message}` };
					return channel?.last("storyFinished") ? { error: null } : null;
				});
				const error = (await result.jsonValue())?.error ?? null;
				if (error !== null) {
					shots.set(id, { error });
					continue;
				}
				await page.addStyleTag({ content: FREEZE_CSS });
				await page.evaluate(async () => {
					await document.fonts.ready;
					await Promise.all(
						Array.from(document.images, (img) =>
							img.decode().catch(() => undefined),
						),
					);
					await new Promise((resolve) =>
						requestAnimationFrame(() => requestAnimationFrame(resolve)),
					);
				});
				shots.set(id, { png: await page.screenshot() });
			} catch (error) {
				shots.set(id, { error: String(error) });
			} finally {
				await page.close();
			}
		}
		await context.close();
	}

	await Promise.all(Array.from({ length: PAGES }, worker));
	await server.stop(true);
	return shots;
}

const base =
	process.argv[2] ??
	(await $`git merge-base HEAD origin/main`.cwd(root).text()).trim();
const baseDir = await mkdtemp(join(tmpdir(), "hidoko-vrt-"));
await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });

let failed = false;
try {
	await $`git worktree add --detach ${baseDir} ${base}`.cwd(root).quiet();
	const [beforeDir, afterDir] = await Promise.all([
		build(baseDir),
		build(root),
	]);
	const browser = await chromium.launch({
		executablePath: process.env.CHROMIUM_PATH,
	});
	const [before, after] = await Promise.all([
		shoot(browser, beforeDir),
		shoot(browser, afterDir),
	]);
	await browser.close();

	const counts = { same: 0, changed: 0, new: 0, deleted: 0, error: 0 };
	for (const [id, shot] of after) {
		const old = before.get(id);
		if ("error" in shot) {
			counts.error++;
			failed = true;
			console.log(`error: ${id}\n  ${shot.error.split("\n")[0]}`);
		} else if (old && "error" in old) {
			// 比べられていないので、新しい story と取り違えない
			counts.error++;
			failed = true;
			console.log(`error: ${id}（比べる相手）\n  ${old.error.split("\n")[0]}`);
		} else if (!old) {
			counts.new++;
			console.log(`new: ${id}`);
			await Bun.write(join(out, `${id}.after.png`), shot.png);
		} else {
			const a = PNG.sync.read(old.png);
			const b = PNG.sync.read(shot.png);
			const diff = new PNG(VIEWPORT);
			const pixels = pixelmatch(
				a.data,
				b.data,
				diff.data,
				VIEWPORT.width,
				VIEWPORT.height,
				{ threshold: 0.05 },
			);
			if (pixels <= NOISE_PIXELS) {
				counts.same++;
				continue;
			}
			counts.changed++;
			console.log(`changed: ${id} (${pixels}px)`);
			await Promise.all([
				Bun.write(join(out, `${id}.before.png`), old.png),
				Bun.write(join(out, `${id}.after.png`), shot.png),
				Bun.write(join(out, `${id}.diff.png`), PNG.sync.write(diff)),
			]);
		}
	}
	for (const id of before.keys()) {
		if (after.has(id)) continue;
		counts.deleted++;
		console.log(`deleted: ${id}`);
	}
	console.log(
		`${base.slice(0, 8)} と比べて ${Object.entries(counts)
			.map(([name, count]) => `${name} ${count}`)
			.join(", ")}（画像は .vrt/）`,
	);
} finally {
	await $`git worktree remove --force ${baseDir}`.cwd(root).quiet().nothrow();
}
process.exit(failed ? 1 : 0);
