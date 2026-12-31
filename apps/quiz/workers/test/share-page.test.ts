import { expect, test } from "bun:test";
import { getCopy } from "../../app/copy";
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
	expect(html).toContain("https://quiz.y-kaz.com/og/report-science.jpg");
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
	expect(html).toContain("https://quiz.y-kaz.com/og/en/report-science.jpg");
	expect(html).toContain('content="https://quiz.y-kaz.com/en/report?g=');
});

test("中身がないか、書き換えられたリンクには手を加えない", async () => {
	for (const path of ["/report", "/challenge?q=<script>&s=1"]) {
		expect((await open(path)).html).toBe(PAGE);
	}
});
