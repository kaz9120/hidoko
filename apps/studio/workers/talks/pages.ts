// スライドを動かすページと、共有したページと、slides.y-kaz.com の HTML。

import { type Copy, getCopy } from "../../app/copy";
import {
	CONFIG_ID,
	FRAME_ID,
	type FrameConfig,
	type StageConfig,
} from "../../stage/config";

/** slides.y-kaz.com に出すもの */
export interface Release {
	work_id: string;
	slug: string;
	listed: number;
	version: string;
	title: string;
	description: string;
	date: string | null;
	event: string | null;
	tag: string | null;
	pages: number | null;
}

const html = (text: string | null | undefined) =>
	String(text ?? "").replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

const jsonScript = (id: string, value: object) =>
	`<script id="${id}" type="application/json">${JSON.stringify(value).replaceAll("<", "\\u003c")}</script>`;

const FONTS = `<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700&amp;family=LINE+Seed+JP:wght@400;700;800&amp;family=Noto+Sans+JP:wght@400;600;700;800&amp;family=Nunito:wght@400;600;700;800&amp;display=block" rel="stylesheet" />`;

/** リンクを貼ったときに出る題と画像 */
export interface Meta {
	siteName: string;
	title: string;
	description: string;
	url: string;
	image?: string;
	canonical: string;
	/** 検索に出さない */
	noindex: boolean;
	textUrl?: string;
}

const metaTags = (m: Meta) =>
	[
		`<title>${html(m.title)}</title>`,
		`<meta name="description" content="${html(m.description)}" />`,
		m.noindex && `<meta name="robots" content="noindex" />`,
		`<link rel="canonical" href="${html(m.canonical)}" />`,
		`<meta property="og:type" content="article" />`,
		`<meta property="og:site_name" content="${html(m.siteName)}" />`,
		`<meta property="og:title" content="${html(m.title)}" />`,
		`<meta property="og:description" content="${html(m.description)}" />`,
		`<meta property="og:url" content="${html(m.url)}" />`,
		m.image &&
			`<meta property="og:image" content="${html(m.image)}" />
<meta property="og:image:width" content="1280" />
<meta property="og:image:height" content="720" />`,
		`<meta name="twitter:card" content="summary_large_image" />`,
		// AI に読ませたい人とクローラーに、全文の在りかを示す
		m.textUrl &&
			`<link rel="alternate" type="text/markdown" href="${html(m.textUrl)}" />`,
	]
		.filter(Boolean)
		.join("\n");

/** スライドを動かす HTML。config は動かす部品（stage/）が読む */
export const deckPage = (options: {
	config: StageConfig;
	deckUrl: string;
	/** 動かす部品の置き場所と版 */
	stage: (file: string) => string;
	meta?: Meta;
}) => `<!doctype html>
<html lang="ja">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
<link rel="icon" href="data:," />
${options.meta ? metaTags(options.meta) : '<meta name="robots" content="noindex" />'}
${FONTS}
<link rel="stylesheet" href="${html(options.stage("player.css"))}" />
${jsonScript(CONFIG_ID, options.config)}
<script defer src="${html(options.deckUrl)}"></script>
<script defer src="${html(options.stage("player.js"))}"></script>
</head>
<body>
<div id="root"></div>
</body>
</html>
`;

// lucide のアイコン（https://lucide.dev）
const icon = (paths: string) =>
	`<svg viewBox="0 0 24 24" aria-hidden="true">${paths}</svg>`;
const ICONS = {
	previous: icon('<path d="m15 18-6-6 6-6"/>'),
	next: icon('<path d="m9 18 6-6-6-6"/>'),
	overview: icon(
		'<rect width="7" height="7" x="3" y="3" rx="1"/><rect width="7" height="7" x="14" y="3" rx="1"/><rect width="7" height="7" x="14" y="14" rx="1"/><rect width="7" height="7" x="3" y="14" rx="1"/>',
	),
	copy: icon(
		'<rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
	),
	copied: icon('<path d="M20 6 9 17l-5-5"/>'),
	fullscreen: icon(
		'<path d="M8 3H5a2 2 0 0 0-2 2v3"/><path d="M21 8V5a2 2 0 0 0-2-2h-3"/><path d="M3 16v3a2 2 0 0 0 2 2h3"/><path d="M16 21h3a2 2 0 0 0 2-2v-3"/>',
	),
};

// 縦長の画面では、スライドと操作の帯を離さず、まとめて縦の真ん中に置く
const FRAME_STYLE = `
:root { color-scheme: dark; }
* { box-sizing: border-box; }
html, body { height: 100%; margin: 0; }
body { display: flex; flex-direction: column; background: #13110e; color: #ebe5d8; font: 14px system-ui, -apple-system, 'Hiragino Sans', sans-serif; }
iframe { flex: 1; min-height: 0; width: 100%; border: 0; }
.bar { position: relative; flex: none; display: flex; align-items: center; gap: 4px; height: 56px; padding: 0 12px; border-top: 1px solid #26221c; }
h1 { flex: 1; min-width: 0; margin: 0 12px; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; font: inherit; color: #a8a094; }
button, a { display: flex; align-items: center; justify-content: center; gap: 8px; flex: none; min-width: 40px; height: 40px; padding: 0 10px; border: 0; border-radius: 6px; background: none; color: inherit; font: inherit; white-space: nowrap; text-decoration: none; cursor: pointer; }
button:hover:not(:disabled), a:hover { background: rgb(244 125 58 / .14); }
button:disabled { opacity: .3; cursor: default; }
a.main, a.main:hover { padding: 0 16px; background: #f47d3a; color: #0a0907; font-weight: 600; }
:focus-visible { outline: 2px solid #f47d3a; outline-offset: 1px; }
svg { width: 20px; height: 20px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
output { min-width: 56px; text-align: center; font-variant-numeric: tabular-nums; }
.done { position: absolute; inset: auto auto 0 0; width: 0; height: 2px; background: #f47d3a; transition: width .4s; }
[hidden] { display: none; }
#copy svg + svg, .copied #copy svg, .said:empty { display: none; }
.copied #copy svg + svg { display: block; color: #7fb069; }
.said { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
@media (orientation: portrait) {
  body { justify-content: center; }
  iframe { flex: none; aspect-ratio: 16 / 9; }
  .tall iframe { flex: 1; aspect-ratio: auto; }
}
@media (max-width: 720px) {
  .bar { padding: 0 4px; }
  h1 { visibility: hidden; margin: 0; }
  button, a { padding: 0 8px; }
  output { min-width: 48px; }
  #copy span { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
}
`;

// 枠の中は、返すとき（deck-site.ts）にも同じように閉じ込めている
const SANDBOX = `sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox" allow="fullscreen"`;

/** 書きかけを再生するページ。操作の帯はなく、枠だけを映す。動かすのは stage/play.ts */
export const playPage = (options: {
	title: string;
	config: FrameConfig;
	script: string;
}) => `<!doctype html>
<html lang="ja">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
<link rel="icon" href="data:," />
<meta name="robots" content="noindex" />
<title>${html(options.title)}</title>
<style>html, body { height: 100%; margin: 0; background: #13110e; } iframe { display: block; width: 100%; height: 100%; border: 0; }</style>
${jsonScript(FRAME_ID, options.config)}
<script defer src="${html(options.script)}"></script>
</head>
<body>
<iframe id="stage" title="${html(options.title)}" ${SANDBOX}></iframe>
</body>
</html>
`;

/** 共有したスライドを見るページ。スライドは枠の中で動く。操作は stage/frame.ts */
export const framePage = (options: {
	lang: string;
	copy: Copy["player"];
	config: FrameConfig;
	script: string;
	meta: Meta;
	title: string;
	/** 全文と PDF。作り終えていなければ渡さない */
	files?: { text: string; pdf: string };
	/** テーマを自分のものに足す画面 */
	add?: string;
}) => {
	const { copy, files } = options;
	const button = (
		name: "previous" | "next" | "overview" | "fullscreen",
		more = "",
	) =>
		`<button type="button" id="${name}" aria-label="${html(copy[name])}" title="${html(copy[name])}"${more}>${ICONS[name]}</button>`;
	return `<!doctype html>
<html lang="${options.lang}">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
<link rel="icon" href="data:," />
${metaTags(options.meta)}
<style>${FRAME_STYLE}</style>
${jsonScript(FRAME_ID, options.config)}
<script defer src="${html(options.script)}"></script>
</head>
<body>
<iframe id="stage" title="${html(options.title)}" ${SANDBOX}></iframe>
<div class="bar">
${button("previous", " disabled")}
<output id="at"></output>
${button("next", " disabled")}
<h1>${html(options.title)}</h1>
${button("overview")}
${button("fullscreen", " hidden")}
${
	files
		? `<button type="button" id="copy" title="${html(copy.copyText)}" data-url="${html(files.text)}">${ICONS.copy}${ICONS.copied}<span>${html(copy.copyText)}</span></button>
<span class="said" role="status" id="copied" data-text="${html(copy.copied)}"></span>
<a href="${html(files.pdf)}" download>${html(copy.pdf)}</a>`
		: ""
}
${options.add ? `<a class="main" href="${html(options.add)}">${html(copy.addTheme)}</a>` : ""}
<div class="done" id="done"></div>
</div>
</body>
</html>
`;
};

const text = getCopy("ja").slidesSite;

const PAGE_STYLE = `
:root { color-scheme: dark; }
body { margin: 0; background: #13110e; color: #ebe5d8; font-family: 'LINE Seed JP', system-ui, sans-serif; }
a { color: inherit; }
.wrap { max-width: 1120px; margin: 0 auto; padding: 0 24px; }
header { padding: 64px 0 24px; }
h1 { font-size: 28px; margin: 0; letter-spacing: 0.02em; }
header p { color: #a8a094; margin: 8px 0 0; }
h2 { font-size: 15px; color: #a8a094; margin: 40px 0 16px; font-weight: 700; letter-spacing: 0.08em; }
.grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 28px; }
.talk { text-decoration: none; display: grid; gap: 8px; align-content: start; }
.talk img { width: 100%; aspect-ratio: 16 / 9; object-fit: cover; border-radius: 10px; background: #1a1814; border: 1px solid #26221c; transition: border-color .3s; }
.talk:hover img { border-color: #f47d3a; }
.meta { font-size: 13px; color: #a8a094; display: flex; gap: 8px; align-items: center; }
.tag { border: 1px solid #3a342b; border-radius: 999px; padding: 1px 8px; font-size: 12px; }
.title { font-size: 17px; font-weight: 700; line-height: 1.5; }
footer { color: #7d7468; font-size: 13px; padding: 64px 0 48px; }
`;

export function indexPage(origin: string, releases: Release[]): string {
	const years = Map.groupBy(releases, (r) => r.date?.slice(0, 4) ?? "—");
	const sections = [...years]
		.map(
			([year, list]) => `<h2>${html(year)}</h2>
<div class="grid">
${list
	.map(
		(r) => `<a class="talk" href="${origin}/${html(r.slug)}/">
<img src="${origin}/${html(r.slug)}/og.png" alt="" loading="lazy" />
<div class="meta"><span>${html(r.date)}</span>${r.tag ? `<span class="tag">#${html(r.tag)}</span>` : ""}${r.event ? `<span>${html(r.event)}</span>` : ""}</div>
<div class="title">${html(r.title)}</div>
</a>`,
	)
	.join("\n")}
</div>`,
		)
		.join("\n");
	const { description } = text;
	const latest = releases[0];
	return `<!doctype html>
<html lang="ja">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>slides.y-kaz.com</title>
<meta name="description" content="${description}" />
<link rel="canonical" href="${origin}/" />
<meta property="og:type" content="website" />
<meta property="og:title" content="slides.y-kaz.com" />
<meta property="og:description" content="${description}" />
<meta property="og:url" content="${origin}/" />
${latest ? `<meta property="og:image" content="${origin}/${html(latest.slug)}/og.png" />` : ""}
<meta name="twitter:card" content="summary_large_image" />
<link rel="icon" href="data:," />
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link href="https://fonts.googleapis.com/css2?family=LINE+Seed+JP:wght@400;700&amp;display=swap" rel="stylesheet" />
<style>${PAGE_STYLE}</style>
</head>
<body>
<div class="wrap">
<header>
<h1>slides.y-kaz.com</h1>
<p>${description}</p>
</header>
${sections || `<p>${text.empty}</p>`}
<footer>© ${text.owner}</footer>
</div>
</body>
</html>
`;
}

export const notFoundPage = (origin: string) => `<!doctype html>
<html lang="ja"><head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" /><title>${text.notFound} ・ slides.y-kaz.com</title><style>${PAGE_STYLE}</style></head>
<body><div class="wrap"><header><h1>${text.notFound}</h1><p><a href="${origin}/">${text.home}</a></p></header></div></body></html>
`;

export const sitemap = (origin: string, releases: Release[]) =>
	`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${["", ...releases.map((r) => `${r.slug}/`)].map((path) => `<url><loc>${origin}/${html(path)}</loc></url>`).join("\n")}
</urlset>
`;
