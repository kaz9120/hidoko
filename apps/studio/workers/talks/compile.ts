// 作品の TSX を、ブラウザで動く JavaScript にする。ファイルごとに保存のときに変え、
// 開くときはつなぐだけにする。つないだものは stage/player.tsx が読む。

import { transform } from "sucrase";
import {
	CSS_URL,
	resolveImport,
	resolvePath,
	THEME_ENTRY,
	THEME_ROOT,
} from "./resolve";
import { parseStoryboard, type Storyboard } from "./storyboard";

export function compile(
	path: string,
	source: string,
): { js: string | null; error: string | null } {
	try {
		const { code } = transform(source, {
			transforms: [
				...(/\.tsx?$/.test(path) ? (["typescript"] as const) : []),
				"jsx",
				"imports",
			],
			jsxRuntime: "automatic",
			production: true,
			filePath: path,
		});
		return { js: code, error: null };
	} catch (err) {
		return {
			js: null,
			error: err instanceof Error ? err.message : String(err),
		};
	}
}

export interface DeckFile {
	path: string;
	body: string | null;
	asset: string | null;
	js: string | null;
	error: string | null;
}

export const ENTRY = "talk.tsx";
export const STORYBOARD = "storyboard.md";

/** つないだ作品。関数の中身だけは JSON にできないので、deckScript が別に書く */
export interface Deck {
	/** パス → 画像の URL */
	assets: Record<string, string>;
	/** パス → 中身。`?raw` で読む文字と CSS */
	texts: Record<string, string>;
	/** パス → 変えられなかった理由 */
	errors: Record<string, string>;
	board: Storyboard | null;
	/** 絵コンテと talk.tsx に日付がないときに使う */
	date: string | null;
	modules: Record<
		string,
		(
			require: (spec: string) => unknown,
			module: { exports: Record<string, unknown> },
			exports: Record<string, unknown>,
		) => void
	>;
}

/** `</script>` や行の区切りの文字が混ざっても、JavaScript として壊れない JSON */
const literal = (value: unknown) =>
	JSON.stringify(value)
		.replaceAll("<", "\\u003c")
		.replaceAll("\u2028", "\\u2028")
		.replaceAll("\u2029", "\\u2029");

export function deckScript(
	files: DeckFile[],
	date: string | null,
	assetUrl: (key: string) => string,
): string {
	const deck: Omit<Deck, "modules"> = {
		assets: {},
		texts: {},
		errors: {},
		board: null,
		date,
	};
	const modules: string[] = [];
	for (const file of files) {
		if (file.asset) deck.assets[file.path] = assetUrl(file.asset);
		else if (file.error) deck.errors[file.path] = file.error;
		else if (file.js !== null) {
			modules.push(
				`${literal(file.path)}:function(require,module,exports){${file.js}\n}`,
			);
		} else if (file.path === STORYBOARD) {
			deck.board = parseStoryboard(file.body ?? "");
		} else if (!file.path.endsWith(".md")) {
			deck.texts[file.path] = file.body ?? "";
		}
	}
	return `window.__deck=${literal(deck)};window.__deck.modules={${modules.join(",\n")}};`;
}

const isTheme = (path: string) => path.startsWith(THEME_ROOT);

const BUILT_IN = new Set([
	"react",
	"react/jsx-runtime",
	"motion/react",
	"virtual:storyboard",
	"@hokuchi/stage",
]);
/** テーマを選ぶようになる前のスライドが使っている */
const OLD_THEMES = new Set([
	"@hokuchi/stage/themes/hokuchi",
	"@hokuchi/stage/themes/hokuchi-light",
]);

const imports = (js: string | null) =>
	[...(js ?? "").matchAll(/\brequire\((?:'([^'\n]+)'|"([^"\n]+)")\)/g)].map(
		([, single, double]) => single ?? double ?? "",
	);

/** entries からたどれるファイルと、絵コンテ */
export function reachable(
	files: DeckFile[],
	entries = [ENTRY, THEME_ENTRY],
): DeckFile[] {
	const byPath = new Map(files.map((f) => [f.path, f]));
	const has = (path: string) => byPath.has(path);
	const found = new Set([STORYBOARD]);
	const queue = [...entries];
	for (const path of queue) {
		const file = byPath.get(path);
		if (!file || found.has(path)) continue;
		found.add(path);
		for (const spec of imports(file.js)) {
			const to = spec.startsWith(".") ? resolveImport(path, spec, has) : null;
			if (to) queue.push(to);
		}
		if (!path.endsWith(".css")) continue;
		for (const [, , spec = ""] of (file.body ?? "").matchAll(CSS_URL)) {
			const to = resolvePath(path, spec);
			if (to) queue.push(to);
		}
	}
	return files.filter((f) => found.has(f.path));
}

/** ブラウザを使わずに分かる間違い。変えられなかったファイルと、見つからない import */
export function sourceProblems(files: DeckFile[]): string[] {
	const paths = new Set(files.map((f) => f.path));
	const problems = paths.has(ENTRY)
		? []
		: [`${ENTRY} is missing. It must export default defineTalk({...}).`];
	if (!paths.has(THEME_ENTRY) && files.some((f) => isTheme(f.path))) {
		problems.push(
			`${THEME_ENTRY} is missing. It must export default defineTheme({...}).`,
		);
	}
	for (const file of files) {
		if (file.error) problems.push(`${file.path}: ${file.error}`);
		for (const spec of imports(file.js)) {
			if (spec.startsWith(".")) {
				if (!resolveImport(file.path, spec, (p) => paths.has(p))) {
					problems.push(`${file.path}: can't find "${spec}".`);
				}
			} else if (!BUILT_IN.has(spec) && !OLD_THEMES.has(spec)) {
				problems.push(
					`${file.path}: "${spec}" can't be imported. Available: ${[...BUILT_IN].join(", ")}, and files in this work.`,
				);
			}
		}
	}
	return problems;
}
