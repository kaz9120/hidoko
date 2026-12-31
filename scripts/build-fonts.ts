/**
 * 各アプリの画面に出る文字だけの書体を Google Fonts から受け取り、`app/fonts/` と `app/fonts.css` に書く。
 *
 * LINE Seed JP は文字を 120 ほどに分けて配っていて、1 つの画面を出すのに何十ものファイルが要る。
 * 届くたびに文字の形が変わり、並べ直しも起きるので、画面の文言の分は 1 つにまとめてアプリに置く。
 * 利用者が打った文字など、ここに入っていない文字は、app-kit の `RestOfFonts` があとから読む。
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

/** Takibi の --font-sans と --font-mono の書体。app-kit の UI_FONTS_HREF とそろえる */
const UI_FONTS = [
	{ file: "inter", family: "Inter", weight: "400..700" },
	{ file: "line-seed-400", family: "LINE Seed JP", weight: "400" },
	{ file: "line-seed-700", family: "LINE Seed JP", weight: "700" },
	{ file: "jetbrains-mono", family: "JetBrains Mono", weight: "400..500" },
];

async function get(url: string): Promise<Response> {
	const res = await fetch(url, { headers: { "User-Agent": USER_AGENT } });
	if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
	return res;
}

const facesIn = (css: string) =>
	[...css.matchAll(/@font-face \{[^}]*\}/g)].map(([face]) =>
		face.replace(/\s+/g, " "),
	);

/** 画面のソースに出てくる文字。コメントは画面に出ないので除く */
async function charactersOf(app: string): Promise<number[]> {
	const found = new Set(Array.from({ length: 95 }, (_, i) => 0x20 + i));
	for (const path of new Bun.Glob("app/**/*.{ts,tsx}").scanSync(app)) {
		if (SKIP.test(`/${path}`)) continue;
		const source = (await Bun.file(join(app, path)).text())
			.replace(/\/\*[\s\S]*?\*\//g, "")
			.replace(/^\s*\/\/.*$/gm, "");
		for (const c of source) found.add(c.codePointAt(0) ?? 0);
	}
	return [...found].filter((c) => c >= 0x20).sort((a, b) => a - b);
}

/** @font-face が受け持つ文字か */
function covers(face: string, character: number): boolean {
	const ranges = face.match(/unicode-range: ([^;]+)/)?.[1] ?? "U+0-10FFFF";
	return [...ranges.matchAll(/U\+([\dA-F]+)(?:-([\dA-F]+))?/gi)].some(
		([, from = "", to = from]) =>
			Number.parseInt(from, 16) <= character &&
			character <= Number.parseInt(to, 16),
	);
}

/** 続く番号をまとめた unicode-range */
function rangeOf(characters: number[]): string {
	const ranges: [from: number, to: number][] = [];
	for (const c of characters) {
		const last = ranges.at(-1);
		if (last && last[1] === c - 1) last[1] = c;
		else ranges.push([c, c]);
	}
	const hex = (c: number) => c.toString(16).toUpperCase();
	return ranges
		.map(([from, to]) =>
			from === to ? `U+${hex(from)}` : `U+${hex(from)}-${hex(to)}`,
		)
		.join(", ");
}

const uiFaces = facesIn(await (await get(UI_FONTS_HREF)).text());

/** 画面の文字だけの書体を 1 つのファイルにして置き、それを読む @font-face を返す */
async function writeFont(
	dir: string,
	{ file, family, weight }: (typeof UI_FONTS)[number],
	characters: number[],
) {
	const faces = uiFaces.filter((face) => face.includes(`'${family}'`));
	const used = characters.filter(
		(c) =>
			faces.some((face) => covers(face, c)) &&
			// 英数字は Inter で出るので、日本語の書体からは除く
			(family !== "LINE Seed JP" || c > 0x7e),
	);
	const params = new URLSearchParams({
		family: `${family}:wght@${weight}`,
		text: String.fromCodePoint(...used),
		display: "swap",
	});
	const css = await get(`https://fonts.googleapis.com/css2?${params}`);
	const [face = "", ...others] = facesIn(await css.text());
	const url = face.match(/url\(([^)]+)\)/)?.[1];
	if (!url || others.length > 0) throw new Error(`${family}: 1 つにならない`);
	const size = await Bun.write(
		join(dir, `${file}.woff2`),
		await (await get(url)).arrayBuffer(),
	);
	const local = face
		.replace(url, `./fonts/${file}.woff2`)
		.replace(/;? *\}$/, `; unicode-range: ${rangeOf(used)}; }`);
	return { size, css: local };
}

/** アプリが足した書体のうち、画面のソースに出てくる文字の分。Google Fonts のファイルをそのまま読む */
async function extraFaces(hrefs: string[], characters: number[]) {
	const css = await Promise.all(
		hrefs.map(async (href) => (await get(href)).text()),
	);
	return css
		.flatMap(facesIn)
		.filter((face) => characters.some((c) => covers(face, c)));
}

for (const path of new Bun.Glob("apps/*/app/root.tsx").scanSync(root)) {
	const app = join(root, path, "../..");
	const { EXTRA_FONT_HREFS = [] } = (await import(
		join(app, "app/lib/fonts.ts")
	).catch(() => ({}))) as { EXTRA_FONT_HREFS?: string[] };
	const characters = await charactersOf(app);
	const [fonts, extra] = await Promise.all([
		Promise.all(
			UI_FONTS.map((font) =>
				writeFont(join(app, "app/fonts"), font, characters),
			),
		),
		extraFaces(EXTRA_FONT_HREFS, characters),
	]);
	const css = [...extra, ...fonts.map((font) => font.css)].join("\n");
	await Bun.write(
		join(app, "app/fonts.css"),
		`/* bun run fonts が書き出す。手で直さない。書体はどれも SIL Open Font License 1.1 */\n${css}\n`,
	);
	const kb = fonts.map(({ size }) => Math.round(size / 1024));
	console.log(`${path.split("/")[1]}: ${characters.length} 字、${kb} KB`);
}
