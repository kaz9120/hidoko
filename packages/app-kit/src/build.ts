// ビルドの設定で使うもの。ブラウザで動く部品とは分けておく。
//
// 置いたばかりのファイルや、しばらく誰も読んでいないファイルは、Cloudflare が 1 つ返すのに
// 0.1〜0.6 秒かかる。小さなファイルに分かれているほど、初めて開く人を待たせる。

import { readdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

interface ModuleInfo {
	isEntry: boolean;
	importers: readonly string[];
	dynamicImporters: readonly string[];
}
type GetModuleInfo = (id: string) => ModuleInfo | null;

/**
 * 部品のファイルの数を減らす Vite のプラグイン。2 つ以上の画面で使うものを、ライブラリと
 * アプリのコードの 2 つにまとめる。ライブラリは、アプリを直しても名前が変わらず、使い回せる。
 */
export function fewerFiles() {
	/** その部品を、初めの読み込みで使う画面（react-router が 1 つずつ入口にする） */
	const cache = new Map<string, Set<string>>();
	function entriesOf(id: string, getModuleInfo: GetModuleInfo): Set<string> {
		const known = cache.get(id);
		if (known) return known;
		const entries = new Set<string>();
		const seen = new Set<string>();
		const queue = [id];
		for (let next = queue.pop(); next !== undefined; next = queue.pop()) {
			if (seen.has(next)) continue;
			seen.add(next);
			const info = getModuleInfo(next);
			if (!info) continue;
			if (info.isEntry || info.dynamicImporters.length > 0) entries.add(next);
			queue.push(...info.importers);
		}
		cache.set(id, entries);
		return entries;
	}

	const manualChunks = (
		id: string,
		{ getModuleInfo }: { getModuleInfo: GetModuleInfo },
	) => {
		const entries = [...entriesOf(id, getModuleInfo)];
		// "\0" で始まるのは、ビルドの道具が足す部品。ライブラリからも使うので、一緒に置かないと
		// 2 つのファイルが互いを読み合い、動かなくなる
		const isLibrary = id.includes("/node_modules/") || id.startsWith("\0");
		const isAlways = entries.some((e) => /\/(entry\.client|root)\.\w+/.test(e));
		if (isLibrary && isAlways) return "library";
		if (entries.length < 2 || getModuleInfo(id)?.isEntry) return undefined;
		return isLibrary ? "library" : "shared";
	};

	return {
		name: "app-kit:fewer-files",
		config: (_config: unknown, { isSsrBuild }: { isSsrBuild?: boolean }) =>
			isSsrBuild
				? undefined
				: { build: { rollupOptions: { output: { manualChunks } } } },
		/** 互いを読み合うファイルができると、本番の画面が動かない。ビルドを止める */
		onLog(_level: string, log: { code?: string; message: string }) {
			if (log.code === "CIRCULAR_CHUNK") throw new Error(log.message);
		},
	};
}

const STYLESHEET = /<link rel="stylesheet" href="(\/assets\/[^"]+\.css)"\/>/g;

/**
 * ビルドで作った HTML に CSS を書き込み、HTML が届いたらすぐに画面を出せるようにする。
 * もとの <link> は、React が HTML を引き継ぐときに探すので、描画を止めない形で残す。
 */
export async function inlineCss(clientDir: string): Promise<void> {
	const files = await readdir(clientDir, { recursive: true });
	const css = new Map<string, string>();
	for (const file of files) {
		if (!/^assets\/[^/]+\.css$/.test(file)) continue;
		const text = await readFile(join(clientDir, file), "utf8");
		// 閉じるタグに見える並びがあると、そこで <style> が終わってしまう
		css.set(`/${file}`, text.replaceAll("</", "<\\/"));
	}
	for (const file of files.filter((name) => name.endsWith(".html"))) {
		const path = join(clientDir, file);
		const html = await readFile(path, "utf8");
		await writeFile(
			path,
			html.replace(
				STYLESHEET,
				(_, href) =>
					`<style>${css.get(href)}</style><link rel="stylesheet" href="${href}" media="print"/>`,
			),
		);
	}
}
