// 公開した URL は外から貼られるので、変えない。

import { beforeEach, describe, expect, test } from "bun:test";
import app, { type Env } from "../app";
import { TALKS } from "../talks";

const ORIGIN = "https://slides.example.test";
const STUDIO = "https://studio.example.test";

/** いま共有しているもの */
let shared: string[];
let asked: unknown[];
beforeEach(() => {
	shared = TALKS.map((talk) => talk.share);
	asked = [];
});

const env: Env = {
	ORIGIN,
	STUDIO_ORIGIN: STUDIO,
	STUDIO: {
		list: async (ids) =>
			ids
				.filter((id) => shared.includes(id))
				.map((id) => ({ id, title: `<題 ${id}>`, description: "" })),
		page: async (_request, id, rest, site) => {
			asked.push([id, rest, site]);
			return shared.includes(id) && rest !== "none" ? new Response(id) : null;
		},
	},
};

const get = (path: string, init?: RequestInit) =>
	app.fetch(
		new Request(ORIGIN + path, init) as Parameters<typeof app.fetch>[0],
		env,
	);

test("公開した 4 本の URL を変えていない", () => {
	expect(TALKS.map((talk) => talk.slug)).toEqual(
		expect.arrayContaining([
			"2026-09-29-devsgarden",
			"2026-10-31-komekaigi",
			"2026-11-25-mosh",
			"2026-12-10-findy",
		]),
	);
	expect(new Set(TALKS.map((talk) => talk.slug)).size).toBe(TALKS.length);
});

test("新しい順に並んでいる", () => {
	const dates = TALKS.map((talk) => talk.date);
	expect(dates).toEqual(dates.toSorted().reverse());
});

test.each(["", "2/", "2/og.png", "og.png", "talk.md", "2026-12-10-findy.pdf"])(
	"発表の /%s は、共有しているスライドをこのサイトの URL で見せる",
	async (rest) => {
		const res = await get(`/2026-12-10-findy/${rest}`);
		expect(res.status).toBe(200);
		expect(asked).toEqual([
			[
				"dde862c237d1f92936fc34",
				rest,
				{ root: `${ORIGIN}/2026-12-10-findy/`, name: "slides.example.test" },
			],
		]);
	},
);

test.each([
	["/2026-12-10-findy", `${ORIGIN}/2026-12-10-findy/`],
	["/_a/abc.png", `${STUDIO}/_deck/a/abc.png`],
	["/p/key/?presenter", `${STUDIO}/p/key/?presenter`],
])("%s は %s へ送る", async (path, to) => {
	expect((await get(path)).headers.get("location")).toBe(to);
});

test.each(["/none/", "/2026-12-10-findy/none", "/constructor/"])(
	"%s は 404",
	async (path) => {
		const res = await get(path);
		expect(res.status).toBe(404);
		expect(await res.text()).toContain("ページが見つかりません");
	},
);

test("読むだけで、書き込みは受け付けない", async () => {
	expect((await get("/", { method: "POST" })).status).toBe(405);
});

describe("一覧とサイトマップ", () => {
	test("共有しているものを載せ、題の記号はそのまま文字にする", async () => {
		const page = await (await get("/")).text();
		const map = await (await get("/sitemap.xml")).text();
		for (const { slug } of TALKS) {
			expect(page).toContain(`${ORIGIN}/${slug}/og.png`);
			expect(map).toContain(`<loc>${ORIGIN}/${slug}/</loc>`);
		}
		expect(page).not.toContain("<題");
	});

	test("共有を止めたものは、一覧からも URL からも消える", async () => {
		shared = shared.filter((id) => id !== "dde862c237d1f92936fc34");
		expect(await (await get("/")).text()).not.toContain("findy");
		expect(await (await get("/sitemap.xml")).text()).not.toContain("findy");
		expect((await get("/2026-12-10-findy/")).status).toBe(404);
	});
});
