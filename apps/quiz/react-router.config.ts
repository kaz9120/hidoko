import { createHash } from "node:crypto";
import { readdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { Config } from "@react-router/dev/config";
import { inlineCss } from "app-kit/build";

/** リンクの中身に合わせて Worker が HTML を書き換えるので、端末に置かない */
const REWRITTEN = /^\/(en\/)?(report|challenge)\/$/;

/** 端末に置く HTML と部品を並べて、Service Worker を書き出す */
async function writeServiceWorker(dir: string) {
	const files = (await readdir(dir, { recursive: true })).sort();
	const pages = files
		.filter((file) => /(^|\/)index\.html$/.test(file))
		.map((file) => `/${file.replace(/index\.html$/, "")}`)
		.filter((page) => !REWRITTEN.test(page));
	const scripts = await Promise.all(
		files
			.filter((file) => /^assets\/.+\.(js|css|svg|woff2)$/.test(file))
			.map(async (file) => ({ file, body: await readFile(join(dir, file)) })),
	);
	const assets = scripts
		// 手元とプレビューだけで動く、画面に印を付ける道具
		.filter(({ body }) => !body.includes("agentation-"))
		.map(({ file }) => `/${file}`);
	const source = await readFile("service-worker.js", "utf8");
	const hash = createHash("sha256").update(source).update(assets.join());
	for (const page of pages) {
		hash.update(await readFile(join(dir, page, "index.html")));
	}
	const head = Object.entries({
		VERSION: hash.digest("hex").slice(0, 12),
		PAGES: pages,
		ASSETS: assets,
	}).map(([name, value]) => `const ${name} = ${JSON.stringify(value)};\n`);
	await writeFile(join(dir, "sw.js"), head.join("") + source);
}

export default {
	ssr: false,
	// クローラーは JS を実行しないので、meta タグを静的 HTML に焼き込む
	prerender: ({ getStaticPaths }) => getStaticPaths(),
	buildEnd: async ({ reactRouterConfig }) => {
		const dir = join(reactRouterConfig.buildDirectory, "client");
		await inlineCss(dir);
		await writeServiceWorker(dir);
	},
} satisfies Config;
