// slides.y-kaz.com の HTML。トップページの文は、公開中のものをそのまま引き継いでいる。

import { getCopy } from "../../app/copy";
import { CONFIG_ID, type StageConfig } from "../../stage/config";
import type { Release } from "./release";

const html = (text: string | null | undefined) =>
	String(text ?? "").replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

const FONTS = `<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700&amp;family=LINE+Seed+JP:wght@400;700;800&amp;family=Noto+Sans+JP:wght@400;600;700;800&amp;family=Nunito:wght@400;600;700;800&amp;display=block" rel="stylesheet" />`;

/** リンクを貼ったときに出る題と画像 */
export interface Meta {
	title: string;
	description: string;
	url: string;
	image: string;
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
		`<meta property="og:site_name" content="slides.y-kaz.com" />`,
		`<meta property="og:title" content="${html(m.title)}" />`,
		`<meta property="og:description" content="${html(m.description)}" />`,
		`<meta property="og:url" content="${html(m.url)}" />`,
		`<meta property="og:image" content="${html(m.image)}" />`,
		`<meta property="og:image:width" content="1280" />`,
		`<meta property="og:image:height" content="720" />`,
		`<meta property="og:locale" content="ja_JP" />`,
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
<script id="${CONFIG_ID}" type="application/json">${JSON.stringify(options.config).replaceAll("<", "\\u003c")}</script>
<script defer src="${html(options.deckUrl)}"></script>
<script defer src="${html(options.stage("player.js"))}"></script>
</head>
<body>
<div id="root"></div>
</body>
</html>
`;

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
