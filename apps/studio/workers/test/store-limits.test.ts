// 作品の保存の限度と、画面の API。

import { beforeEach, describe, expect, spyOn, test } from "bun:test";
import { cleanUp, MAX_TEXT, Store } from "../store";
import { ORIGIN, TestApp } from "./harness";

const PNG = Uint8Array.of(137, 80, 78, 71);

let app: TestApp;
let store: Store;
beforeEach(() => {
	app = new TestApp();
	store = new Store(app.env, "ann");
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
