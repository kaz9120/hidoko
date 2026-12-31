const firstMatch = (face: string, pattern: RegExp) =>
	face.match(pattern)?.[1]?.trim() ?? "";

async function cssOf(sheet: CSSStyleSheet): Promise<string> {
	try {
		return [...sheet.cssRules].map((rule) => rule.cssText).join("\n");
	} catch {
		// 別のサイトの CSS（Google Fonts）は中を読めないので、同じものを取ってくる。
		// 取れなくても、よく使う文字の分は自分の CSS にある
		if (!sheet.href) return "";
		return fetch(sheet.href).then(
			(res) => (res.ok ? res.text() : ""),
			() => "",
		);
	}
}

function covers(range: string, characters: number[]): boolean {
	const ranges = [...range.matchAll(/U\+([\da-f]+)(?:-([\da-f]+))?/gi)].map(
		([, from = "", to = from]) =>
			[Number.parseInt(from, 16), Number.parseInt(to, 16)] as const,
	);
	return (
		ranges.length === 0 ||
		characters.some((c) => ranges.some(([from, to]) => from <= c && c <= to))
	);
}

const files = new Map<string, Promise<string>>();

/** フォントのファイルを data URL にする。2 回目の書き出しからは取り直さない */
function dataUrlOf(url: string): Promise<string> {
	const known = files.get(url);
	if (known) return known;
	const file = (async () => {
		const res = await fetch(url);
		if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
		const blob = await res.blob();
		return new Promise<string>((resolve, reject) => {
			const reader = new FileReader();
			reader.onload = () => resolve(String(reader.result));
			reader.onerror = () => reject(reader.error);
			reader.readAsDataURL(blob);
		});
	})();
	files.set(url, file);
	file.catch(() => files.delete(url));
	return file;
}

/**
 * `node` の文字を描くのに要る書体だけを埋め込んだ CSS を返す。
 *
 * html-to-image に任せると、日本語の書体を分けた数百のファイルを毎回すべて取り直し、
 * 書き出しに何秒もかかる。
 */
export async function embedFonts(node: HTMLElement): Promise<string> {
	const families = [node, ...node.querySelectorAll("*")]
		.map((el) => getComputedStyle(el).fontFamily)
		.join();
	// 大文字への変換などで、元の文字にない英数字が出ることがある
	const characters = [...new Set(`Aa0 ${node.textContent}`)].map(
		(c) => c.codePointAt(0) ?? 0,
	);
	const css = await Promise.all([...document.styleSheets].map(cssOf));
	const faces = new Map<string, Promise<string>>();
	for (const [face] of css
		.join("\n")
		.matchAll(/@[\w-]+\s*\{[^{}]*unicode-range[^{}]*\}/g)) {
		const family = firstMatch(face, /font-family:([^;}]+)/).replace(
			/["']/g,
			"",
		);
		const url = firstMatch(face, /url\(["']?([^"')]+)/);
		if (!url || !families.includes(family)) continue;
		if (!covers(firstMatch(face, /unicode-range:([^;}]+)/), characters))
			continue;
		// fonts.css と Google Fonts の両方にある書体は、1 つにまとめる
		const key = [
			family,
			firstMatch(face, /font-style:([^;}]+)/),
			firstMatch(face, /font-weight:([^;}]+)/),
			url,
		].join();
		if (faces.has(key)) continue;
		faces.set(
			key,
			dataUrlOf(url).then((data) => face.replace(url, data)),
		);
	}
	return (await Promise.all(faces.values())).join("\n");
}
