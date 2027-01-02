// import の行き先の決め方。Worker の検査と、ブラウザで動かす部品（stage/player.tsx）が同じものを使う。

/** 選んだテーマのファイルは、作品のファイルとぶつからないように、この下に置いてつなぐ */
export const THEME_ROOT = "@theme/";
export const THEME_FILE = "theme.tsx";
export const THEME_ENTRY = THEME_ROOT + THEME_FILE;

/** CSS の中で、作品のファイルを指している url() */
export const CSS_URL = /url\(\s*(['"]?)(\.[^'")]+)\1\s*\)/g;

/**
 * `from` から見た相対パスを、作品の中のパスにする。外に出るなら null。
 * テーマとスライドは持ち主が違うことがあるので、互いのファイルも外とみなす
 */
export function resolvePath(from: string, spec: string): string | null {
	const parts = from.split("/").slice(0, -1);
	for (const part of spec.split("/")) {
		if (part === "..") {
			if (parts.pop() === undefined) return null;
		} else if (part !== "." && part !== "") parts.push(part);
	}
	const path = parts.join("/");
	// 「./@theme」だけでも index.tsx を読めてしまうので、フォルダーそのものもテーマの中とみなす
	return `${path}/`.startsWith(THEME_ROOT) === from.startsWith(THEME_ROOT)
		? path
		: null;
}

const EXTENSIONS = [
	"",
	".tsx",
	".ts",
	".jsx",
	".js",
	"/index.tsx",
	"/index.ts",
];

export function resolveImport(
	from: string,
	spec: string,
	has: (path: string) => boolean,
): string | null {
	const base = resolvePath(from, spec.replace(/\?raw$/, ""));
	if (base === null) return null;
	const found = EXTENSIONS.find((ext) => has(base + ext));
	return found === undefined ? null : base + found;
}
