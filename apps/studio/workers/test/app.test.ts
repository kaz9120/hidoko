import { Database } from "bun:sqlite";
import { beforeEach, describe, expect, spyOn, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
	Client,
	StreamableHTTPClientTransport,
} from "@modelcontextprotocol/client";
import type { PlanDetail, TextFile, WorkDetail, WorkItem } from "../api";
import { PLANS } from "../plans";
import { cleanUp, Store } from "../store";
import { keepInside } from "../talks/capture";
import { draftUrl } from "../talks/deck";
import {
	noteOf,
	parseStoryboard,
	talkSeconds,
	withNote,
} from "../talks/storyboard";
import { createWork } from "../works";
import { DECK, ORIGIN, TestApp } from "./harness";

let app: TestApp;
beforeEach(() => {
	app = new TestApp();
});

const PNG = Uint8Array.of(137, 80, 78, 71);

async function connect(user = "ann") {
	const client = new Client({ name: "test", version: "1.0.0" });
	await client.connect(
		new StreamableHTTPClientTransport(new URL(`${ORIGIN}/mcp`), {
			fetch: (url, init) => app.fetch(new Request(url, init)),
			requestInit: { headers: { authorization: `Bearer mcp:${user}` } },
		}),
	);
	/** ツールの答えの文。断られたら投げる */
	const call = async (name: string, args: Record<string, unknown> = {}) => {
		const { content, isError } = await client.callTool({
			name,
			arguments: args,
		});
		const text = content
			.map((c) => (c.type === "text" ? c.text : `[${c.type}]`))
			.join("\n");
		if (isError) throw new Error(text);
		return text;
	};
	return {
		client,
		call,
		// biome-ignore lint/suspicious/noExplicitAny: ツールごとに形の違う JSON を読む
		json: async (name: string, args?: Record<string, unknown>): Promise<any> =>
			JSON.parse(await call(name, args)),
	};
}

async function create(kind: "article" | "talk", title = "はじめての焚き火") {
	const ann = await app.device("ann");
	const res = await ann.send("POST", "/api/works", { kind, title });
	const { id } = (await res.json()) as { id: string };
	const get = async () =>
		(await (await ann.request(`/api/works/${id}`)).json()) as WorkDetail;
	return { ann, id, get };
}

const SHARE = {
	title: "焚き火の話",
	description: "火を起こす",
	date: "2026-09-29",
};

describe("使える人", () => {
	test("ログインしていなければ断る", async () => {
		expect((await app.fetch(`${ORIGIN}/api/works`)).status).toBe(401);
	});

	test("許されていない人は、画面からも MCP からも使えない", async () => {
		const bob = await app.device("bob");
		expect((await bob.request("/api/works")).status).toBe(403);
		await expect(connect("bob")).rejects.toThrow();
	});

	test("ほかのサイトから書き込めない", async () => {
		const ann = await app.device("ann");
		const res = await ann.request("/api/works", {
			method: "POST",
			headers: { "sec-fetch-site": "same-site" },
			body: "{}",
		});
		expect(res.status).toBe(403);
	});

	test("画面のトークンで MCP は使えない", async () => {
		const res = await app.fetch(`${ORIGIN}/mcp`, {
			method: "POST",
			headers: { authorization: "Bearer api:ann" },
			body: "{}",
		});
		expect(res.status).toBe(401);
	});

	test("ほかの人の作品は、ないものとして扱う", async () => {
		const { id } = await create("article");
		app.db.run("INSERT INTO members (user_id) VALUES ('bob')");
		const bob = await app.device("bob");
		for (const [method, path, body] of [
			["GET", ""],
			["PATCH", "", { title: "x" }],
			["DELETE", ""],
			["PUT", "/file?path=article.md&base=0", "x"],
			["DELETE", "/file?path=article.md"],
			["POST", "/assets?path=assets/a.png", "x"],
			["POST", "/share", SHARE],
			["DELETE", "/share"],
		] as const) {
			const res = await bob.send(method, `/api/works/${id}${path}`, body);
			expect([method, path, res.status]).toEqual([method, path, 404]);
		}
		const mcp = await connect("bob");
		await expect(
			mcp.call("read_file", { work_id: id, path: "article.md" }),
		).rejects.toThrow("No work");
	});
});

describe("記事", () => {
	test("AI が書いたものを画面で読み、画面で直したものを AI が読む", async () => {
		const mcp = await connect();
		const { id } = await mcp.json("create_work", {
			kind: "article",
			title: "薪の割り方",
		});
		await mcp.call("write_file", {
			work_id: id,
			path: "article.md",
			content: "広葉樹を割る。",
		});
		const ann = await app.device("ann");
		const work = (await (
			await ann.request(`/api/works/${id}`)
		).json()) as WorkDetail;
		expect(work.article?.body).toBe("広葉樹を割る。");

		const save = (base: number, body: string) =>
			ann.send(
				"PUT",
				`/api/works/${id}/file?path=article.md&base=${base}`,
				body,
			);
		const base = work.article?.updatedAt ?? 0;
		expect((await save(base, "針葉樹を割る。")).status).toBe(200);
		// 読んだあとに書き換えられていたら、上書きしない
		expect((await save(base, "竹を割る。")).status).toBe(409);
		expect(
			await mcp.call("read_file", { work_id: id, path: "article.md" }),
		).toBe("針葉樹を割る。");
	});

	test("edit_file は、1 か所に決まらなければ何も変えない", async () => {
		const { id, get } = await create("article");
		const mcp = await connect();
		const at = { work_id: id, path: "article.md" };
		await mcp.call("write_file", { ...at, content: "火。火。薪。" });
		const edit = (edits: object[]) => mcp.call("edit_file", { ...at, edits });
		await expect(
			edit([
				{ old_text: "薪", new_text: "炭" },
				{ old_text: "火", new_text: "灰" },
			]),
		).rejects.toThrow("Edit 2");
		await edit([{ old_text: "薪", new_text: "$&炭" }]);
		expect((await get()).article?.body).toBe("火。火。$&炭。");
	});

	test("上書きしたものと消したものを、版から戻せる", async () => {
		const { id } = await create("article");
		const mcp = await connect();
		const at = { work_id: id, path: "article.md" };
		await mcp.call("write_file", { ...at, content: "1 回目" });
		await mcp.call("write_file", { ...at, content: "2 回目" });
		await mcp.call("delete_file", at);
		const { versions } = await mcp.json("list_versions", at);
		const texts = [];
		for (const { version } of versions) {
			texts.push(await mcp.call("read_file", { ...at, version }));
		}
		expect(texts).toEqual(["2 回目", "1 回目", ""]);
	});

	test("題、タグ、本文から探す", async () => {
		const { ann, id } = await create("article", "100% 広葉樹");
		await create("article", "炭の話");
		const mcp = await connect();
		await mcp.call("write_file", {
			work_id: id,
			path: "article.md",
			content: "よく燃える",
		});
		const search = async (q: string) =>
			(
				(await (
					await ann.request(`/api/works?q=${encodeURIComponent(q)}`)
				).json()) as { works: WorkItem[] }
			).works.map((w) => w.title);
		expect(await search("燃える 広葉樹")).toEqual(["100% 広葉樹"]);
		expect(await search("%")).toEqual(["100% 広葉樹"]);
		expect(await search("海")).toEqual([]);
	});
});

describe("画像", () => {
	test("AI は 1 回だけ使える URL へ送る", async () => {
		const { id, get } = await create("article");
		const mcp = await connect();
		const at = { work_id: id, path: "assets/fire.png" };
		const { url } = await mcp.json("create_upload", at);
		const put = () => app.fetch(url, { method: "PUT", body: PNG });
		expect((await put()).status).toBe(200);
		expect((await put()).status).toBe(404);
		expect(await mcp.call("read_file", at)).toStartWith("[image]");

		const image = await app.fetch((await get()).assets[at.path] ?? "");
		expect(image.headers.get("content-type")).toBe("image/png");
		expect(new Uint8Array(await image.arrayBuffer())).toEqual(PNG);
	});

	test("画像でないものと、作品の外を指すパスは断る", async () => {
		const { ann, id } = await create("article");
		for (const path of ["page.html", "../a.png", "/a.png", "a//b.png"]) {
			const res = await ann.send(
				"POST",
				`/api/works/${id}/assets?path=${encodeURIComponent(path)}`,
				"x",
			);
			expect([path, res.status]).toEqual([path, 400]);
		}
	});

	test("SVG は、単独で開いてもスクリプトが動かないように返す", async () => {
		const { id, get } = await create("article");
		await (await connect()).call("write_file", {
			work_id: id,
			path: "assets/a.svg",
			content: "<svg/>",
		});
		const res = await app.fetch((await get()).assets["assets/a.svg"] ?? "");
		expect(res.headers.get("content-security-policy")).toContain("sandbox");
	});
});

describe("スライド", () => {
	const open = async (url = "") => {
		const res = await app.fetch(url);
		return { status: res.status, text: await res.text(), headers: res.headers };
	};

	test("書きかけは、本人が持つ URL でだけ開ける", async () => {
		const { get } = await create("talk");
		const talk = (await get()).talk;
		const page = await open(talk?.playUrl);
		expect(page.status).toBe(200);
		expect(page.text).toContain(talk?.draftUrl ?? "-");
		expect((await open(talk?.draftUrl)).status).toBe(200);
		expect((await open(`${talk?.draftUrl}deck.js`)).text).toContain(
			"scenes/cover.tsx",
		);
		for (const url of [
			`${ORIGIN}/p/unknown/`,
			`${talk?.playUrl}more/`,
			`${DECK}/p/unknown/`,
		]) {
			expect([url, (await open(url)).status]).toEqual([url, 404]);
		}
	});
});

test("一覧に出す 1 枚目は、スライドかテーマを直すまで同じ版を指す", async () => {
	const app = new TestApp();
	const ann = await app.device("ann");
	const store = new Store(app.env, "ann");
	await createWork(store, "article", "記事");
	const sea = await createWork(store, "theme", "海");
	const talk = await createWork(store, "talk", "波の話", sea.id);
	const covers = async () => {
		const res = await ann.request("/api/works");
		const { works } = (await res.json()) as { works: WorkItem[] };
		return new Map(works.map((w) => [w.kind, w.coverUrl]));
	};
	const versionOf = (url = "") => new URL(url).searchParams.get("v");

	const first = await covers();
	expect(first.get("article")).toBeUndefined();
	const url = first.get("talk") ?? "";
	expect(new URL(url).searchParams.has("cover")).toBe(true);
	expect((await app.fetch(url)).status).toBe(200);
	expect(versionOf((await covers()).get("talk"))).toBe(versionOf(url));

	await Bun.sleep(5);
	await store.write(talk.id, "scenes/cover.tsx", "export default 1;");
	const edited = versionOf((await covers()).get("talk"));
	expect(Number(edited)).toBeGreaterThan(Number(versionOf(url)));
	await Bun.sleep(5);
	await store.write(sea.id, "theme.css", ".stage { --fg: navy; }");
	expect(Number(versionOf((await covers()).get("talk")))).toBeGreaterThan(
		Number(edited),
	);
});

test("画面で題を変えると、コードにある同じ題も変わる。書き分けた題には触れない", async () => {
	const app = new TestApp();
	const ann = await app.device("ann");
	const store = new Store(app.env, "ann");
	const talk = await createWork(store, "talk", "薪の話");
	const rename = (title: string) =>
		ann.send("PATCH", `/api/works/${talk.id}`, { title });
	const code = async () => (await store.read(talk.id, "talk.tsx")).body ?? "";

	const title = '「$&」と "火"';
	expect((await rename(title)).status).toBe(204);
	expect((await store.get(talk.id)).title).toBe(title);
	expect(await code()).toContain(`title: ${JSON.stringify(title)},`);
	expect(await code()).not.toContain("薪の話");

	const own = (await code()).replace(JSON.stringify(title), '"薪\\nの話"');
	await store.write(talk.id, "talk.tsx", own);
	expect((await rename("斧の話")).status).toBe(204);
	expect(await code()).toBe(own);

	const bob = await app.device("bob");
	app.db.run("INSERT INTO members (user_id) VALUES ('bob')");
	const denied = await bob.send("PATCH", `/api/works/${talk.id}`, {
		title: "乗っ取り",
	});
	expect(denied.status).toBe(404);
	expect((await store.get(talk.id)).title).toBe("斧の話");
});

test("枠の中に見せる URL は短い間だけ使え、再生の URL を含まない", async () => {
	const { id } = await createWork(new Store(app.env, "ann"), "talk", "題");
	const { preview_key } = await new Store(app.env, "ann").get(id);
	const url = await draftUrl(app.env, { id, preview_key });
	const open = async (to: string) => (await app.fetch(to)).status;
	expect(url).not.toContain(preview_key);
	expect(await open(url)).toBe(200);
	expect(await open(`${DECK}/p/${preview_key}/`)).toBe(404);
	expect(await open(url.replace(/\w(?=\/$)/, "x"))).toBe(404);
	const later = Date.now() + 2 * 60 * 60_000;
	const clock = spyOn(Date, "now").mockReturnValue(later);
	expect(await open(url)).toBe(404);
	// 期限だけを延ばしても使えない
	expect(
		await open(url.replace(/\.(\d+)\./, (_, h) => `.${Number(h) + 9}.`)),
	).toBe(404);
	clock.mockRestore();
});

test("撮影のブラウザは、スライドが使うものだけを読み、ほかのページへ移らない", async () => {
	type Handler = (request: unknown) => void;
	let handler: Handler = () => {};
	const page = {
		setRequestInterception: async () => {},
		on: (_: string, next: Handler) => {
			handler = next;
		},
	};
	const deck = `${DECK}/p/key/`;
	await keepInside(page as never, app.env, deck);
	const passes = (url: string, navigation = false) => {
		let passed = false;
		handler({
			url: () => url,
			isNavigationRequest: () => navigation,
			continue: async () => {
				passed = true;
			},
			abort: async () => {},
		});
		return passed;
	};
	expect(passes(`${deck}?shot=all`, true)).toBe(true);
	expect(passes(`${deck}deck.js`)).toBe(true);
	expect(passes("https://fonts.gstatic.com/a.woff2")).toBe(true);
	expect(passes("https://evil.example/?text=x", true)).toBe(false);
	expect(passes("https://evil.example/?text=x")).toBe(false);
	expect(passes("https://fonts.gstatic.com/a", true)).toBe(false);
	expect(passes(`${ORIGIN}/api/works`)).toBe(false);
});

test("画面の URL を直接開いても、画面を返す", async () => {
	const res = await app.fetch(`${ORIGIN}/works/abc`);
	expect(res.status).toBe(200);
	// 枠の中の作品を、ほかのサイトへ移動させない
	expect(res.headers.get("content-security-policy")).toContain(
		`frame-src ${DECK}/;`,
	);
	expect((await app.fetch(`${ORIGIN}/missing.js`)).status).toBe(404);
});

test("手引きは一覧に出ず、AI には場所を教える", async () => {
	const mcp = await connect();
	const { guides, works } = await mcp.json("list_works");
	expect(works).toEqual([]);
	await mcp.call("write_file", {
		work_id: guides.work_id,
		path: "voice.md",
		content: "# 声（毎回読む）\n\n短く書く",
	});
	expect((await mcp.json("list_works")).guides.files).toEqual([
		{ path: "voice.md", about: "声（毎回読む）" },
	]);
	const ann = await app.device("ann");
	const res = await ann.request("/api/guides");
	const { files } = (await res.json()) as { files: TextFile[] };
	expect(files.map((f) => f.body)).toEqual(["# 声（毎回読む）\n\n短く書く"]);
});

test("利用者がいま見ているところを、AI が知る", async () => {
	const mcp = await connect();
	const create = async (title: string) =>
		(await mcp.json("create_work", { kind: "talk", title })).id as string;
	const [a, b] = [await create("焚き火"), await create("薪")];
	expect(await mcp.json("list_works")).not.toHaveProperty("userIsViewing");

	const ann = await app.device("ann");
	const see = async (id: string, state: string, touched: boolean) =>
		expect(
			(await ann.send("PUT", `/api/works/${id}/view`, { state, touched }))
				.status,
		).toBe(204);
	await see(a, "cover/0", true);
	await Bun.sleep(2);
	await see(b, "problem/1", true);
	// 裏に開いたままのページの知らせは、いま見ているものを変えない
	await see(a, "cover/0", false);

	const { userIsViewing } = await mcp.json("list_works");
	expect(userIsViewing).toEqual({ work_id: b, state: "problem/1" });
	expect(await mcp.json("get_work", { work_id: b })).toMatchObject({
		userIsViewing,
	});
	expect(await mcp.json("get_work", { work_id: a })).not.toHaveProperty(
		"userIsViewing",
	);
});

test("ツールを、画面で決める公開と削除を除いてそろえている", async () => {
	const { client } = await connect();
	const { tools } = await client.listTools();
	expect(
		tools.map((t) => t.name).filter((n) => /publish|delete/.test(n)),
	).toEqual(["delete_file"]);
	expect(tools).toHaveLength(16);
});

test("作品を消すと、ほかで使っていない画像も消える", async () => {
	const { ann, id } = await create("article");
	const other = await create("article");
	for (const name of ["a", "b"]) {
		await ann.request(`/api/works/${id}/assets?path=assets/${name}.png`, {
			method: "POST",
			body: PNG,
		});
	}
	await (await connect()).call("copy_files", {
		from_work_id: id,
		to_work_id: other.id,
		prefix: "assets/a",
	});
	expect((await ann.send("DELETE", `/api/works/${id}`)).status).toBe(204);
	expect(app.bucket.objects.size).toBe(1);
	expect(Object.keys((await other.get()).assets)).toEqual(["assets/a.png"]);
});

test("アカウントを消した人の作品は、片づけのときに消える", async () => {
	await create("article");
	await cleanUp(app.env);
	expect(app.db.query("SELECT COUNT(*) AS n FROM works").get()).toEqual({
		n: 1,
	});
	app.idSite.users.delete("ann");
	await cleanUp(app.env);
	for (const table of ["works", "files", "versions", "members"]) {
		expect(app.db.query(`SELECT COUNT(*) AS n FROM ${table}`).get()).toEqual({
			n: 0,
		});
	}
});

describe("プラン", () => {
	const setPlan = (plan: string) =>
		app.db.run("UPDATE members SET plan = ? WHERE user_id = 'ann'", [plan]);
	/** 置いてあるファイルの大きさを、実物を置かずに変える */
	const resize = (path: string, size: number) =>
		app.db.run("UPDATE files SET size = ? WHERE path = ?", [size, path]);
	type Ann = Awaited<ReturnType<typeof create>>["ann"];
	const add = async (ann: Ann, id: string, name: string, body = PNG) =>
		(
			await ann.request(`/api/works/${id}/assets?path=assets/${name}.png`, {
				method: "POST",
				body,
			})
		).status;
	const planOf = async (ann: Ann) =>
		(await (await ann.request("/api/plan")).json()) as PlanDetail;

	test("足した人はフリーで始まり、前からの人（作者）は無制限になる", async () => {
		const ann = await app.device("ann");
		expect((await planOf(ann)).plan).toBe("free");

		const db = new Database(":memory:");
		const dir = join(import.meta.dir, "../../migrations");
		db.exec(readFileSync(join(dir, "0001_works.sql"), "utf8"));
		db.run("INSERT INTO members (user_id) VALUES ('kaz')");
		db.exec(readFileSync(join(dir, "0002_plans.sql"), "utf8"));
		expect(db.query("SELECT plan FROM members").all()).toEqual([
			{ plan: "unlimited" },
		]);
	});

	test("容量がいっぱいなら、新しい画像は断る", async () => {
		const { ann, id } = await create("article");
		const mcp = await connect();
		expect(await add(ann, id, "a")).toBe(200);
		resize("assets/a.png", PLANS.free.storage);
		expect(await add(ann, id, "b")).toBe(507);
		expect(app.bucket.objects.size).toBe(1);
		await expect(
			mcp.call("create_upload", { work_id: id, path: "assets/b.png" }),
		).rejects.toThrow("500 of 500 MB");
		// 小さなものへの置き換えと、上のプランでは置ける
		expect(await add(ann, id, "a", Uint8Array.of(1, 2))).toBe(200);
		expect(await add(ann, id, "b")).toBe(200);
		resize("assets/a.png", PLANS.free.storage);
		setPlan("plus");
		expect(await add(ann, id, "c")).toBe(200);
		resize("assets/a.png", PLANS.plus.storage);
		expect(await add(ann, id, "d")).toBe(507);
		setPlan("unlimited");
		expect(await add(ann, id, "d")).toBe(200);
	});

	test("上限を大きく超えていても、文章は直せて、画像は小さくできる", async () => {
		const { ann, id } = await create("article");
		const mcp = await connect();
		await add(ann, id, "a");
		resize("assets/a.png", 2 * PLANS.free.storage);
		await mcp.call("write_file", {
			work_id: id,
			path: "article.md",
			content: "火",
		});
		await mcp.call("create_upload", { work_id: id, path: "assets/a.png" });
		expect(await add(ann, id, "a")).toBe(200);
	});

	test("写した画像を置き換えると、増える分を数える", async () => {
		const { ann, id } = await create("article");
		const other = await create("article");
		await add(ann, id, "a");
		await (await connect()).call("copy_files", {
			from_work_id: id,
			to_work_id: other.id,
			prefix: "assets/a",
		});
		resize("assets/a.png", PLANS.free.storage);
		expect(await add(ann, other.id, "a")).toBe(507);
	});

	test("画像を何度置き換えても、作品を消せば実物が残らない", async () => {
		const { ann, id } = await create("article");
		for (let i = 0; i < 55; i++) await add(ann, id, "a", Uint8Array.of(i));
		await ann.send("DELETE", `/api/works/${id}`);
		expect(app.bucket.objects.size).toBe(0);
	});

	test("写した画像は 1 つと数え、ほかの人の分は数えない", async () => {
		const { ann, id } = await create("article");
		const other = await create("article");
		await add(ann, id, "a");
		await (await connect()).call("copy_files", {
			from_work_id: id,
			to_work_id: other.id,
			prefix: "assets/a",
		});
		expect((await planOf(ann)).used.storage).toBe(PNG.length);
		app.db.run("INSERT INTO members (user_id) VALUES ('bob')");
		const bob = await app.device("bob");
		expect((await planOf(bob)).used).toEqual({ storage: 0, checks: 0 });
	});

	test("スライドの検査は、今月の回数を使い切ると断る", async () => {
		const { ann, id } = await create("talk");
		const store = new Store(app.env, "ann");
		await store.countCheck(id);
		expect((await planOf(ann)).used.checks).toBe(1);
		app.db.run("UPDATE checks SET count = ?", [PLANS.free.checks - 1]);
		await store.countCheck(id);
		await expect(store.countCheck(id)).rejects.toThrow("all 100 slide checks");
		expect((await planOf(ann)).used.checks).toBe(PLANS.free.checks);
		setPlan("unlimited");
		await store.countCheck(id);
		setPlan("free");
		app.db.run("UPDATE checks SET month = '2026-01'");
		await store.countCheck(id);
		expect((await planOf(ann)).used.checks).toBe(1);
		// 1 本作るのに何回使ったかが分かるように、作品ごとにも数える
		expect(
			app.db.query("SELECT checks FROM works WHERE kind = 'talk'").get(),
		).toEqual({
			checks: 4,
		});
	});

	test("書き間違いのあるスライドの検査は、回数に数えない", async () => {
		const { ann, id } = await create("talk");
		const mcp = await connect();
		await mcp.call("write_file", {
			work_id: id,
			path: "talk.tsx",
			content: "export default (",
		});
		await mcp.call("check_work", { work_id: id });
		await mcp.call("view_slides", { work_id: id }).catch(() => {});
		expect((await planOf(ann)).used.checks).toBe(0);
	});

	test("古い画像の片づけは、いま使っているもの、共有中のもの、作者の分を残す", async () => {
		const DAY = 24 * 60 * 60_000;
		const { ann, id } = await create("talk");
		const other = await create("article");
		for (const name of ["gone", "copied", "shared", "recent"]) {
			await add(ann, id, name);
		}
		const key = (name: string) =>
			(
				app.db
					.query(
						"SELECT asset FROM files WHERE path = ? UNION SELECT asset FROM versions WHERE path = ?",
					)
					.get(`assets/${name}.png`, `assets/${name}.png`) as { asset: string }
			).asset;
		const keys = Object.fromEntries(
			["gone", "copied", "shared", "recent"].map((n) => [n, key(n)]),
		);
		const mcp = await connect();
		await mcp.call("copy_files", {
			from_work_id: id,
			to_work_id: other.id,
			prefix: "assets/copied",
		});
		for (const name of Object.keys(keys)) {
			await mcp.call("delete_file", {
				work_id: id,
				path: `assets/${name}.png`,
			});
		}
		const savedAt = (name: string, days: number) =>
			app.db.run("UPDATE versions SET saved_at = ? WHERE path = ?", [
				Date.now() - days * DAY,
				`assets/${name}.png`,
			]);
		savedAt("gone", 50);
		savedAt("copied", 50);
		savedAt("shared", 35);
		savedAt("recent", 29);
		await ann.send("POST", `/api/works/${id}/share`, SHARE);
		// 40 日前に共有する版を写し、そのあとに shared を消した
		app.db.run("UPDATE shares SET snapshot_at = ?", [Date.now() - 40 * DAY]);

		const left = () =>
			Object.keys(keys).filter((n) => app.bucket.objects.has(keys[n] ?? ""));
		setPlan("unlimited");
		await cleanUp(app.env);
		expect(left()).toEqual(["gone", "copied", "shared", "recent"]);
		setPlan("free");
		await cleanUp(app.env);
		expect(left()).toEqual(["copied", "shared", "recent"]);
	});
});

test("テーマを足す前の作品は、表を作り直しても残る", () => {
	const db = new Database(":memory:");
	const dir = join(import.meta.dir, "../../migrations");
	const migrate = (file: string) =>
		db.exec(readFileSync(join(dir, file), "utf8"));
	for (const file of ["0001_works", "0002_plans", "0003_shares"]) {
		migrate(`${file}.sql`);
	}
	db.run(`INSERT INTO works (id, user_id, kind, title, tags, cover, url, date, preview_key, created_at, updated_at, checks)
		VALUES ('t', 'kaz', 'talk', '題', '["火"]', 'a.png', 'https://example.com/', '2026-01-02', 'key', 1, 2, 3),
			('g', 'kaz', 'guide', 'Guides', '[]', NULL, NULL, NULL, 'key2', 4, 5, 0)`);
	const before = db.query("SELECT * FROM works ORDER BY id").all();
	migrate("0004_themes.sql");
	const added = { theme_id: null, source_id: null };
	expect(db.query("SELECT * FROM works ORDER BY id").all()).toEqual(
		before.map((row) => ({ ...(row as object), ...added, no_sharing: 0 })),
	);
	// 手引きは 1 人に 1 つのまま
	expect(() =>
		db.run(`INSERT INTO works (id, user_id, kind, title, preview_key, created_at, updated_at)
			VALUES ('g2', 'kaz', 'guide', 'x', 'key3', 1, 1)`),
	).toThrow();
});

test("AI は、テーマを作り、選び、リンクから足せる。共有を許すことはできない", async () => {
	app.db.run("INSERT INTO members (user_id) VALUES ('bob')");
	const [ann, bob] = [await connect(), await connect("bob")];
	const sea = await ann.json("create_work", { kind: "theme", title: "海" });
	const talk = await ann.json("create_work", { kind: "talk", title: "波の話" });
	const { themes } = await ann.json("list_works");
	expect(themes).toEqual([{ id: sea.id, title: "海" }]);
	expect(talk.theme_id).toBe(sea.id);
	expect((await ann.json("get_work", { work_id: sea.id })).usedBy).toEqual([
		"波の話",
	]);

	await (await app.device("ann")).send("POST", `/api/works/${sea.id}/share`, {
		...SHARE,
		date: null,
	});
	const { sharedUrl } = await ann.json("get_work", { work_id: sea.id });
	const mine = await bob.json("add_theme", { url: sharedUrl });
	expect(mine.id).not.toBe(sea.id);
	expect(await bob.json("get_work", { work_id: mine.id })).toMatchObject({
		addedFrom: sharedUrl,
		updateAvailable: false,
	});

	await ann.call("update_work", { work_id: sea.id, no_sharing: true });
	await expect(bob.call("add_theme", { url: sharedUrl })).rejects.toThrow(
		"stopped sharing",
	);
	await expect(
		ann.call("update_work", { work_id: sea.id, no_sharing: false }),
	).rejects.toThrow();
});

describe("絵コンテ", () => {
	const BOARD = `# 焚き火の話
聴衆: 火を見たい人
持ち時間: 10 分

## 1. はじめに

### cover — 表紙
伝えること: 火は育つ

1. 題
   > 山本です。
   >
   > 火の話をします。
2. 〔実物〕薪の写真

### end — 終わり

1. ありがとう
   > おしまい
`;

	test("話すことだけを書き換え、ほかの行は変えない", () => {
		expect(noteOf(BOARD, "cover/0")).toBe("山本です。\n\n火の話をします。");
		expect(noteOf(BOARD, "cover/1")).toBe("");
		expect(noteOf(BOARD, "cover/2")).toBeNull();
		expect(withNote(BOARD, "gone/0", "a")).toBeNull();

		const added = withNote(BOARD, "cover/1", "1. これは薪\n\n# です\n");
		expect(added).toBe(
			BOARD.replace(
				"薪の写真\n",
				"薪の写真\n   > 1. これは薪\n   >\n   > # です\n",
			),
		);
		expect(noteOf(added ?? "", "cover/1")).toBe("1. これは薪\n\n# です");
		expect(withNote(added ?? "", "cover/1", " ")).toBe(BOARD);
		expect(withNote(BOARD, "cover/0", noteOf(BOARD, "cover/0") ?? "")).toBe(
			BOARD,
		);
	});

	test("持ち時間を読み、ほかの覚え書きは入れない", () => {
		const board = parseStoryboard(BOARD);
		expect(board.minutes).toBe(10);
		expect(board.scenes[0]?.notes).toEqual([
			"山本です。\n\n火の話をします。",
			"",
		]);
		expect(JSON.stringify(board)).not.toMatch(/火を見たい人|火は育つ/);
		expect(parseStoryboard("time: 5 min").minutes).toBe(5);
		expect(parseStoryboard("# 題").minutes).toBeNull();
	});

	test("話す長さは、日本語の字数と英語の語数から見積もる", () => {
		expect(talkSeconds("あ".repeat(350))).toBe(60);
		expect(talkSeconds("、。 「」".repeat(50))).toBe(0);
		expect(talkSeconds("wood ".repeat(130))).toBe(60);
	});

	test("画面は、絵コンテとほかの文章を読める。ほかの人のものは読めない", async () => {
		const { ann, id, get } = await create("talk");
		const mcp = await connect();
		const write = (path: string, content: string) =>
			mcp.call("write_file", { work_id: id, path, content });
		await write("storyboard.md", BOARD);
		await write("plot.md", "案");
		const { talk } = await get();
		expect(talk?.storyboard?.body).toBe(BOARD);
		expect(talk?.docs).toEqual(["plot.md"]);

		const path = `/api/works/${id}/file?path=plot.md`;
		const file = (await (await ann.request(path)).json()) as TextFile;
		expect(file.body).toBe("案");
		expect((await ann.request(`${path}x`)).status).toBe(404);
		app.db.run("INSERT INTO members (user_id) VALUES ('bob')");
		const bob = await app.device("bob");
		expect((await bob.request(path)).status).toBe(404);
	});
});
