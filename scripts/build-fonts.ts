/**
 * 各アプリの画面に出る文字の @font-face だけを Google Fonts から抜き出し、`app/fonts.css` に書く。
 *
 * LINE Seed JP は文字を 120 ほどに分けて配っていて、CSS の全部は圧縮しても 60 KB ある。これを
 * 読み終わるまで画面が出ないので、最初に要る分だけをアプリの CSS に入れ、残りは画面が出てから
 * app-kit の `RestOfFonts` で読む。ここに入っていない文字も、少し遅れて同じ書体になる。
 *
 * 使い方: bun run fonts（画面の文言を大きく変えたときに動かす）
 */
import { join } from "node:path";
import { UI_FONTS_HREF } from "../packages/app-kit/src/fonts-href";

const root = join(import.meta.dir, "..");
// 返ってくる CSS はブラウザで変わる。woff2 と unicode-range を使える新しい Chrome を名乗る
const USER_AGENT =
	"Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36";
// 問題は数千問あり、ほぼすべての文字を使う。字の種類の表も、画面には出ない
const SKIP =
	/\.(stories|test)\.tsx?$|\/data\/questions\/|\/title-readability\.ts$/;

interface Face {
	css: string;
	ranges: [from: number, to: number][];
}

async function facesOf(href: string): Promise<Face[]> {
	const res = await fetch(href, { headers: { "User-Agent": USER_AGENT } });
	if (!res.ok) throw new Error(`${href}: HTTP ${res.status}`);
	const css = await res.text();
	return [...css.matchAll(/@font-face \{[^}]*\}/g)].map(([face]) => ({
		css: face.replace(/\s+/g, " "),
		ranges: [
			...(face.match(/unicode-range: ([^;]+)/)?.[1] ?? "U+0-10FFFF").matchAll(
				/U\+([\dA-F]+)(?:-([\dA-F]+))?/gi,
			),
		].map(([, from = "", to = from]) => [
			Number.parseInt(from, 16),
			Number.parseInt(to, 16),
		]),
	}));
}

/** 画面のソースに出てくる文字。コメントは画面に出ないので除く */
async function charactersOf(app: string): Promise<number[]> {
	const found = new Set<number>();
	for (const path of new Bun.Glob("app/**/*.{ts,tsx}").scanSync(app)) {
		if (SKIP.test(`/${path}`)) continue;
		const source = (await Bun.file(join(app, path)).text())
			.replace(/\/\*[\s\S]*?\*\//g, "")
			.replace(/^\s*\/\/.*$/gm, "");
		for (const c of source) found.add(c.codePointAt(0) ?? 0);
	}
	return [...found];
}

for (const path of new Bun.Glob("apps/*/app/root.tsx").scanSync(root)) {
	const app = join(root, path, "../..");
	const { FONT_HREFS = [UI_FONTS_HREF] } = (await import(
		join(app, "app/lib/fonts.ts")
	).catch(() => ({}))) as { FONT_HREFS?: string[] };
	const characters = await charactersOf(app);
	const faces = (await Promise.all(FONT_HREFS.map(facesOf))).flat();
	const used = faces.filter(({ ranges }) =>
		characters.some((c) => ranges.some(([from, to]) => from <= c && c <= to)),
	);
	const css = used.map((face) => face.css).join("\n");
	await Bun.write(
		join(app, "app/fonts.css"),
		`/* bun run fonts が書き出す。手で直さない */\n${css}\n`,
	);
	console.log(
		`${path.split("/")[1]}: ${used.length}/${faces.length} 個、圧縮して ${Bun.gzipSync(css).length} バイト`,
	);
}
