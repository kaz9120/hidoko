import { expect, test } from "bun:test";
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
	expect(html).toContain("教養の通知表は「自然の探究者」");
	expect(html).toContain("https://quiz.y-kaz.com/og/report-science.jpg");
	expect(html).toContain("初見の正答率は72%");
	expect(html).toMatch(
		/og:url" content="https:\/\/quiz\.y-kaz\.com\/report\?g=/,
	);
	expect(html).toContain('content="summary_large_image"');
	expect(res.headers.get("ETag")).toBeNull();
});

test("挑戦状のリンクも、点に合わせる", async () => {
	const { html } = await open("/challenge/?q=001101201301401&s=3");
	expect(html).toContain("5問中3問正解した人からの挑戦状");
	expect(html).toContain("/og/challenge.jpg");
});

test("中身がないか、書き換えられたリンクには手を加えない", async () => {
	for (const path of ["/report", "/challenge?q=<script>&s=1"]) {
		expect((await open(path)).html).toBe(PAGE);
	}
});
