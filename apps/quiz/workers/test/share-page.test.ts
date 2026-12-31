import { expect, test } from "bun:test";
import { join } from "node:path";
import { getCopy } from "../../app/copy";
import { decodePng } from "../png";
import { ORIGIN, TestApp } from "./harness";

const PAGE = `<title>x</title><meta name="description" content="d"><meta property="og:title" content="t"><meta property="og:description" content="d"><meta property="og:image" content="i"><meta property="og:url" content="u"><meta name="twitter:card" content="summary_large_image">`;

const open = async (path: string) => {
	const app = new TestApp();
	const asked: string[] = [];
	app.env.ASSETS = {
		fetch: async (input: Request | URL) => {
			asked.push(
				input instanceof URL ? input.pathname : new URL(input.url).pathname,
			);
			return new Response(PAGE, { headers: { ETag: "x" } });
		},
	} as never;
	const res = await app.fetch(new Request(ORIGIN + path));
	return { res, html: await res.text(), asked };
};

test("通知表のリンクは、見出しと画像を中身に合わせる", async () => {
	const { res, html, asked } = await open(
		"/report?g=4343454343&p=72&d=3&t=science",
	);
	expect(asked).toEqual(["/report/"]);
	expect(html).toContain(getCopy("ja").titles.science);
	expect(html).toContain(
		"https://quiz.y-kaz.com/og/report.png?g=4343454343&p=72&t=science",
	);
	expect(html).toContain("72%");
	expect(html).toMatch(
		/og:url" content="https:\/\/quiz\.y-kaz\.com\/report\?g=/,
	);
	expect(html).toContain('content="summary_large_image"');
	expect(res.headers.get("ETag")).toBeNull();
});

test("挑戦状のリンクも、点に合わせる", async () => {
	const { html } = await open("/challenge/?q=001101201301401&s=3");
	expect(html).toContain(getCopy("ja").site.name);
	expect(html).toContain("/og/challenge.jpg");
});

test("英語の URL では、英語の見出しと画像にする", async () => {
	const { html, asked } = await open(
		"/en/report?g=4343454343&p=72&d=3&t=science",
	);
	expect(asked).toEqual(["/en/report/"]);
	expect(html).toContain(getCopy("en").titles.science);
	expect(html).toContain(
		"https://quiz.y-kaz.com/og/en/report.png?g=4343454343",
	);
	expect(html).toContain('content="https://quiz.y-kaz.com/en/report?g=');
});

test("中身がないか、書き換えられたリンクには手を加えない", async () => {
	for (const path of ["/report", "/challenge?q=<script>&s=1"]) {
		expect((await open(path)).html).toBe(PAGE);
	}
});

/** 作り置きの画像を public から読み、一度作った画像を覚えておくサイト */
function imageApp() {
	const app = new TestApp();
	const read: string[] = [];
	app.env.ASSETS = {
		fetch: async (url: URL) => {
			read.push(url.pathname);
			return new Response(
				Bun.file(join(import.meta.dir, "../../public", url.pathname)),
			);
		},
	} as never;
	const made = new Map<string, Response>();
	globalThis.caches = {
		default: {
			match: async (key: string) => made.get(key)?.clone(),
			put: async (key: string, res: Response) => void made.set(key, res),
		},
	} as never;
	return { app, read };
}

test("通知表の画像に、評価のグラフと数字を重ねる", async () => {
	const { app, read } = imageApp();
	const open = async (path: string) => {
		const res = await app.fetch(new Request(ORIGIN + path));
		expect(res.headers.get("Content-Type")).toBe("image/png");
		return decodePng(new Uint8Array(await res.arrayBuffer()));
	};
	const query = "p=57&t=science&n=1160&s=7";
	const image = await open(`/og/report.png?g=5555555555&${query}`);
	expect([image.width, image.height]).toEqual([1200, 630]);
	const at = (x: number, y: number, from = image) => {
		const i = from.pixels[y * from.width + x] * 3;
		return [...(from.palette ?? [])].slice(i, i + 3);
	};
	// 真上の頂点は、評価が 5 なら橙、1 なら地のまま
	expect(at(812, 114)).toEqual([0xf4, 0x7d, 0x3a]);
	const low = await open(`/og/report.png?g=1111111111&${query}`);
	expect(at(812, 114, low)).not.toEqual([0xf4, 0x7d, 0x3a]);

	// 余分な値が付いても、同じ画像は作り直さない
	const before = read.length;
	await open(`/og/report.png?g=5555555555&${query}&x=1`);
	expect(read.length).toBe(before);
	await open(`/og/en/report.png?g=5555555555&${query}`);
	expect(read).toContain("/og/en/report/science.png");
});

test("通知表の画像を作れないときは、サイトの画像を返す", async () => {
	const { app, read } = imageApp();
	await app.fetch(new Request(`${ORIGIN}/og/report.png?g=9`));
	expect(read).toEqual(["/og/site.jpg"]);
});
