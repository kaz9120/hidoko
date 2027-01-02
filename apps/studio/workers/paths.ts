// 作品の中のファイルの種類は、名前だけで決める。

import { THEME_ROOT } from "./talks/resolve";

const ASSET_TYPES: Record<string, string> = {
	png: "image/png",
	jpg: "image/jpeg",
	jpeg: "image/jpeg",
	gif: "image/gif",
	webp: "image/webp",
	avif: "image/avif",
	svg: "image/svg+xml",
	mp4: "video/mp4",
};
const TEXT = new Set([
	...["md", "txt", "json", "csv", "yaml", "yml"],
	...["tsx", "ts", "jsx", "js", "css"],
]);
const CODE = new Set(["tsx", "ts", "jsx", "js"]);

const extension = (path: string) =>
	path.slice(path.lastIndexOf(".") + 1).toLowerCase();

/** R2 に置くファイルの Content-Type。文字のファイルなら undefined */
export const assetType = (path: string): string | undefined =>
	ASSET_TYPES[extension(path)];

export const isText = (path: string) => TEXT.has(extension(path));
export const isCode = (path: string) => CODE.has(extension(path));
export const isSvg = (path: string) => extension(path) === "svg";

/** 使えるパスなら null、使えなければ理由 */
export function pathProblem(path: string): string | null {
	if (path.length > 200) return "The path is too long (200 characters max).";
	// biome-ignore lint/suspicious/noControlCharactersInRegex: 制御文字を断る
	if (/[\u0000-\u001f\\?#%"'`<>]/.test(path)) {
		return "The path has a character that can't be used.";
	}
	if (path.split("/").some((p) => p === "" || p === "." || p === "..")) {
		return "Use a relative path without empty parts, '.' or '..'.";
	}
	if (path.startsWith(THEME_ROOT)) {
		return `"${THEME_ROOT}" is where the theme of a talk goes. Use another folder.`;
	}
	if (!isText(path) && !assetType(path)) {
		return `Unsupported file type. Text: ${[...TEXT].join(", ")}. Images and video: ${Object.keys(ASSET_TYPES).join(", ")}.`;
	}
	return null;
}
