// 一覧と、見つからないときの HTML。

import type { Talk } from "./talks";

type Listed = Talk & { title: string };

const text = {
	description: "焚き火を愛するエンジニア 山本一将の発表資料です。",
	owner: "山本一将",
	empty: "公開中の発表はまだありません",
	notFound: "ページが見つかりません",
	home: "発表の一覧へ",
};

const html = (value: string) =>
	value.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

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

export function indexPage(origin: string, talks: Listed[]): string {
	const years = Map.groupBy(talks, (t) => t.date.slice(0, 4));
	const sections = [...years]
		.map(
			([year, list]) => `<h2>${html(year)}</h2>
<div class="grid">
${list
	.map(
		(t) => `<a class="talk" href="${origin}/${html(t.slug)}/">
<img src="${origin}/${html(t.slug)}/og.png" alt="" loading="lazy" />
<div class="meta"><span>${html(t.date)}</span><span class="tag">#${html(t.tag)}</span><span>${html(t.event)}</span></div>
<div class="title">${html(t.title)}</div>
</a>`,
	)
	.join("\n")}
</div>`,
		)
		.join("\n");
	const { description } = text;
	const latest = talks[0];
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

export const sitemap = (origin: string, talks: Listed[]) =>
	`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${["", ...talks.map((t) => `${t.slug}/`)].map((path) => `<url><loc>${origin}/${html(path)}</loc></url>`).join("\n")}
</urlset>
`;
