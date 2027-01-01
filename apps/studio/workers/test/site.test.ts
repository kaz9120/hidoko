// 公開したスライドの URL と、作品の保存の限度。公開した URL は外から貼られるので、変えない。

import { beforeEach, describe, expect, spyOn, test } from "bun:test";
import { cleanUp, MAX_TEXT, Store } from "../store";
import { ReleaseFiles } from "../talks/release";
import { ORIGIN, SLIDES, TestApp } from "./harness";

const PNG = Uint8Array.of(137, 80, 78, 71);

let app: TestApp;
let store: Store;
beforeEach(() => {
	app = new TestApp();
	store = new Store(app.env, "ann");
});

const get = (path: string, init?: RequestInit) =>
	app.fetch(`${SLIDES}${path}`, init);
const release = () =>
	app.db.query("SELECT * FROM releases").get() as {
		work_id: string;
		version: string;
	};

/** 公開し、画像と PDF もできた状態にする */
async function published(slug = "fire", pages = 2) {
	const ann = await app.device("ann");
	const { id } = await store.create("talk", "焚き火");
	await store.write(id, "talk.tsx", "export default {};");
	const publish = (over = {}) =>
		ann.send("POST", `/api/works/${id}/publish`, {
			title: "焚き火の話",
			description: "火を起こす",
			date: "2026-09-29",
			event: null,
			listed: true,
			slug,
			...over,
		});
	expect((await publish()).status).toBe(204);
	const prefix = `r/${id}/${release().version}`;
	for (const [name, contentType] of [
		["talk.md", "text/markdown; charset=utf-8"],
		["1.png", "image/png"],
		["2.png", "image/png"],
		["slides.pdf", "application/pdf"],
	] as const) {
		await app.env.FILES.put(`${prefix}/${name}`, name, {
			httpMetadata: { contentType },
		});
	}
	app.db.run("UPDATE releases SET pages = ?", [pages]);
	return { ann, id, publish };
}

describe("公開したスライドの URL", () => {
	beforeEach(async () => {
		await published();
	});

	test.each([
		["/fire/", "text/html; charset=utf-8"],
		["/fire/2/", "text/html; charset=utf-8"],
		["/fire/deck.js", "text/javascript; charset=utf-8"],
		["/fire/talk.md", "text/markdown; charset=utf-8"],
		["/fire/fire.pdf", "application/pdf"],
		["/fire/og.png", "image/png"],
		["/fire/2/og.png", "image/png"],
		["/robots.txt", "text/plain"],
		["/sitemap.xml", "application/xml"],
	])("%s を開ける", async (path, type) => {
		const res = await get(path);
		expect(res.status).toBe(200);
		expect(res.headers.get("content-type")).toBe(type);
		expect(res.headers.get("x-content-type-options")).toBe("nosniff");
	});

	test("リンクの画像は、そのページのもの", async () => {
		expect(await (await get("/fire/og.png")).text()).toBe("1.png");
		expect(await (await get("/fire/2/og.png")).text()).toBe("2.png");
		const html = await (await get("/fire/2/")).text();
		expect(html).toContain(`${SLIDES}/fire/2/og.png`);
		expect(html).toContain("(2 / 2)");
	});

	test.each([
		["/fire", "/fire/"],
		["/fire/2", "/fire/2/"],
		["/fire/9/", "/fire/"],
	])("%s は %s へ送る", async (path, to) => {
		const res = await get(path);
		expect(res.status).toBe(302);
		expect(res.headers.get("location")).toBe(SLIDES + to);
	});

	test.each([
		"/none/",
		"/fire/none",
		"/fire/0/",
		"/fire/2/none",
		"/fire/2/og.png/",
		"/fire/other.pdf",
		"/_a/none",
		"/_stage/secret.js",
	])("%s は 404", async (path) => {
		expect((await get(path)).status).toBe(404);
	});

	test("再生機は、今の版の番号が付いているときだけ使い回させる", async () => {
		const cacheOf = async (v: string) =>
			(await get(`/_stage/player.js?v=${v}`)).headers.get("cache-control");
		expect(await cacheOf("v1")).toContain("immutable");
		expect(await cacheOf("v0")).toBe("no-store");
	});

	test("読むだけで、書き込みは受け付けない", async () => {
		for (const method of ["POST", "PUT", "DELETE"]) {
			expect((await get("/fire/", { method })).status).toBe(405);
		}
	});
});

describe("公開と取り下げ", () => {
	test("取り下げると、画像や全文も開けなくなり、置き場からも消える", async () => {
		const { ann, id } = await published();
		await ann.send("DELETE", `/api/works/${id}/publish`);
		for (const path of [
			"/fire/",
			"/fire/deck.js",
			"/fire/talk.md",
			"/fire/fire.pdf",
		]) {
			expect([path, (await get(path)).status]).toEqual([path, 404]);
		}
		expect([...app.bucket.objects.keys()]).toEqual([]);
	});

	test("作品を消すと、公開したものも開けなくなる", async () => {
		const { ann, id } = await published();
		await ann.send("DELETE", `/api/works/${id}`);
		expect((await get("/fire/")).status).toBe(404);
		expect([...app.bucket.objects.keys()]).toEqual([]);
	});

	test("公開し直しても、最初の公開日時と、リンクだけの URL は変わらない", async () => {
		const { publish } = await published();
		app.db.run("UPDATE releases SET published_at = 1");
		await publish();
		expect(app.db.query("SELECT published_at FROM releases").get()).toEqual({
			published_at: 1,
		});

		await publish({ listed: false });
		const slug = () =>
			(app.db.query("SELECT slug FROM releases").get() as { slug: string })
				.slug;
		const secret = slug();
		expect(secret).not.toBe("fire");
		await publish({ listed: false });
		expect(slug()).toBe(secret);
	});

	test("公開し直したら、前の版の画像だけを片づける", async () => {
		const { id, publish } = await published();
		const old = `r/${id}/${release().version}/`;
		await publish({ title: "焚き火の話 2" });
		const now = `r/${id}/${release().version}/`;
		await app.env.FILES.put(`${now}1.png`, "new");
		await app.env.FILES.put("r/other/v1/1.png", "other");
		const files = new ReleaseFiles({} as never, app.env);
		// biome-ignore lint/complexity/useLiteralKeys: 撮影を除いて、片づけだけを確かめる
		await files["removeOld"](id);
		const keys = [...app.bucket.objects.keys()];
		expect(keys.filter((k) => k.startsWith(old))).toEqual([]);
		expect(keys).toContain(`${now}1.png`);
		expect(keys).toContain("r/other/v1/1.png");
	});

	test("公開のときに決めた日付は作品にも残り、公開の状態が画面に出る", async () => {
		const { ann, id, publish } = await published();
		const work = async () =>
			(await (await ann.request(`/api/works/${id}`)).json()) as {
				date: string;
				talk: { published: { listed: boolean } };
			};
		expect(await work()).toMatchObject({
			date: "2026-09-29",
			talk: { published: { listed: true } },
		});
		await publish({ listed: false, date: null });
		expect(await work()).toMatchObject({
			date: "2026-09-29",
			talk: { published: { listed: false } },
		});
	});

	test("記事は公開できない", async () => {
		const ann = await app.device("ann");
		const { id } = await store.create("article", "薪");
		const res = await ann.send("POST", `/api/works/${id}/publish`, {
			title: "薪",
			description: "",
			date: null,
			event: null,
			listed: true,
			slug: "wood",
		});
		expect(res.status).toBe(400);
		expect((await get("/wood/")).status).toBe(404);
	});

	test("取り下げたあとに画像を作る番が来ても、何もしない", async () => {
		const files = new ReleaseFiles(
			{ storage: { get: async () => "gone" } } as never,
			app.env,
		);
		await files.alarm();
		expect(app.bucket.objects.size).toBe(0);
	});
});

describe("保存の限度", () => {
	const codeOf = (run: Promise<unknown>) =>
		run.then(
			() => "ok",
			(err: { code?: string }) => err.code,
		);

	test("大きすぎる文字、画像でないもの、空の画像は断り、前の中身を残す", async () => {
		const { id } = await store.create("article", "薪");
		await store.write(id, "article.md", "前の中身");
		expect(
			await codeOf(store.write(id, "article.md", "a".repeat(MAX_TEXT + 1))),
		).toBe("too_large");
		expect(await codeOf(store.write(id, "a.png", "文字"))).toBe("invalid");
		expect(await codeOf(store.putAsset(id, "article.md", PNG))).toBe("invalid");
		expect(await codeOf(store.putAsset(id, "a.png", new Uint8Array()))).toBe(
			"invalid",
		);
		expect((await store.read(id, "article.md")).body).toBe("前の中身");
		expect(await store.files(id)).toHaveLength(1);
	});

	test("使えない名前のファイルは作れない", async () => {
		const { id } = await store.create("article", "薪");
		for (const path of [
			`${"a".repeat(200)}.md`,
			"a\\b.md",
			"a?.md",
			'a".md',
			"a\u0000.md",
			"./a.md",
			"a/../b.md",
			"run.exe",
			"none",
		]) {
			expect([path, await codeOf(store.write(id, path, "x"))]).toEqual([
				path,
				"invalid",
			]);
		}
	});

	test("1 つの作品に置けるファイルは 300 まで。上書きはできる", async () => {
		const { id } = await store.create("article", "薪");
		for (let i = 0; i < 300; i++) await store.write(id, `${i}.md`, "x");
		expect(await codeOf(store.write(id, "300.md", "x"))).toBe("too_large");
		expect(await codeOf(store.write(id, "0.md", "y"))).toBe("ok");
		const other = await store.create("article", "炭");
		await store.write(other.id, "new.md", "x");
		expect(await codeOf(store.copy(other.id, id, "new"))).toBe("too_large");
		expect(await codeOf(store.copy(other.id, id, "none"))).toBe("not_found");
	});

	test("同じ中身で保存しても版は増えず、古い版は 50 まで残す", async () => {
		const { id } = await store.create("article", "薪");
		for (let i = 0; i < 55; i++) await store.write(id, "article.md", `${i}`);
		await store.write(id, "article.md", "54");
		const versions = await store.versions(id, "article.md");
		expect(versions).toHaveLength(50);
		const newest = await store.version(id, "article.md", versions[0]?.id ?? 0);
		expect(newest.body).toBe("53");
		expect(await codeOf(store.version(id, "article.md", 9999))).toBe(
			"not_found",
		);
		expect(await codeOf(store.read(id, "none.md"))).toBe("not_found");
	});

	test("ほかの作品の版は、番号を知っていても読めない", async () => {
		const mine = await store.create("article", "薪");
		await store.write(mine.id, "article.md", "1");
		await store.write(mine.id, "article.md", "2");
		const [version] = await store.versions(mine.id, "article.md");
		const bob = new Store(app.env, "bob");
		const his = await bob.create("article", "炭");
		await bob.write(his.id, "article.md", "x");
		expect(
			await codeOf(bob.version(his.id, "article.md", version?.id ?? 0)),
		).toBe("not_found");
	});
});

describe("画像を送る URL", () => {
	const put = (url: string, body: Uint8Array | string = PNG) =>
		app.fetch(url, { method: "PUT", body: body as string });

	test("1 時間で使えなくなり、片づけで消える", async () => {
		const { id } = await store.create("article", "薪");
		const url = await store.createUpload(id, "a.png");
		app.db.run("UPDATE uploads SET expires_at = 1");
		expect((await put(url)).status).toBe(404);
		expect(await store.files(id)).toEqual([]);
		await cleanUp(app.env);
		expect(app.db.query("SELECT * FROM uploads").all()).toEqual([]);
	});

	test("使えない名前と、文字のファイルには作らない。空なら 400", async () => {
		const { id } = await store.create("article", "薪");
		for (const path of ["../a.png", "a.md"]) {
			await expect(store.createUpload(id, path)).rejects.toThrow();
		}
		const url = await store.createUpload(id, "a.png");
		expect((await put(url, "")).status).toBe(400);
	});

	test("作品を消したあとは使えない", async () => {
		const { id } = await store.create("article", "薪");
		const url = await store.createUpload(id, "a.png");
		await store.remove(id);
		expect((await put(url)).status).toBe(404);
		expect(app.bucket.objects.size).toBe(0);
	});
});

describe("画面の API", () => {
	test("形の合わない依頼と、ない経路を断る", async () => {
		const ann = await app.device("ann");
		const { id } = await store.create("article", "薪");
		for (const [method, path, body, status] of [
			["POST", "/api/works", {}, 400],
			["POST", "/api/works", "{", 400],
			["POST", "/api/works", { kind: "guide", title: "x" }, 400],
			["PATCH", `/api/works/${id}`, { url: "javascript:alert(1)" }, 400],
			["PUT", `/api/works/${id}/file?base=0`, "x", 400],
			["GET", "/api/none", undefined, 404],
			["GET", "/api/constructor", undefined, 404],
		] as const) {
			const res = await ann.send(method, path, body);
			expect([method, path, res.status]).toEqual([method, path, status]);
		}
	});

	test("回数が多すぎると断り、制限の仕組みが落ちても使える", async () => {
		const ann = await app.device("ann");
		app.limited = true;
		expect((await ann.request("/api/works")).status).toBe(429);
		const log = spyOn(console, "error").mockImplementation(() => {});
		app.env.RL_CLIENT.limit = async () => {
			throw new Error("down");
		};
		expect((await ann.request("/api/works")).status).toBe(200);
		log.mockRestore();
	});

	test("作品の中身は、ブラウザや途中の機器に残させない", async () => {
		const ann = await app.device("ann");
		const res = await ann.request("/api/works");
		expect(res.headers.get("cache-control")).toBe("no-store");
		const page = await app.fetch(`${ORIGIN}/`);
		expect(page.headers.get("x-frame-options")).toBe("DENY");
	});
});
