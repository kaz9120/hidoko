// テーマ。スライドは指すだけで、ほかの人のものはリンクから写して使う。
// もとの持ち主が直しても消しても、写した人のスライドが変わらないことを守る。

import { beforeEach, describe, expect, spyOn, test } from "bun:test";
import type { SharedTheme, ThemeItem, WorkDetail } from "../api";
import { cleanUp, Store } from "../store";
import { checkTalk } from "../talks/check";
import { reachable, sourceProblems } from "../talks/compile";
import { deckFiles } from "../talks/deck";
import { shareOf } from "../talks/share";
import { addTheme, themesOf } from "../themes";
import { createWork } from "../works";
import { DECK, ORIGIN, TestApp } from "./harness";

const SVG = '<svg xmlns="http://www.w3.org/2000/svg"/>';

let app: TestApp;
let ann: Awaited<ReturnType<TestApp["device"]>>;
let bob: Awaited<ReturnType<TestApp["device"]>>;
let annStore: Store;
let bobStore: Store;

beforeEach(async () => {
	app = new TestApp();
	app.db.run("INSERT INTO members (user_id) VALUES ('bob')");
	[ann, bob] = [await app.device("ann"), await app.device("bob")];
	annStore = new Store(app.env, "ann");
	bobStore = new Store(app.env, "bob");
});

type Device = typeof ann;
const json = async <T>(device: Device, path: string) =>
	(await (await device.request(path)).json()) as T;
const themes = async (device: Device) =>
	(await json<{ themes: ThemeItem[] }>(device, "/api/themes")).themes;
const detail = (device: Device, id: string) =>
	json<WorkDetail>(device, `/api/works/${id}`);

/** ann が作って共有したテーマ */
async function shared() {
	const theme = await createWork(annStore, "theme", "海");
	await annStore.write(theme.id, "assets/wave.svg", SVG);
	await annStore.write(
		theme.id,
		"theme.css",
		".stage { --stage-bg: url(./assets/wave.svg); }",
	);
	await annStore.write(theme.id, "memo.md", "内緒");
	const res = await ann.send("POST", `/api/works/${theme.id}/share`, {
		title: "海",
		description: "",
		date: null,
	});
	expect(res.status).toBe(204);
	const share = (await shareOf(app.env, theme.id))?.id ?? "";
	return { id: theme.id, share };
}
const add = async (device: Device, share: string) =>
	device.send("POST", `/api/themes/${share}`);
const added = async (device: Device, share: string) =>
	((await (await add(device, share)).json()) as { id: string }).id;
const css = async (store: Store, id: string) =>
	(await store.read(id, "theme.css")).body;

describe("自分のテーマ", () => {
	test("1 つもなければ、はじめのテーマを 1 つだけ置く", async () => {
		await Promise.all([themesOf(annStore), themesOf(annStore)]);
		const [first, ...rest] = await themes(ann);
		expect(rest).toEqual([]);
		const files = await deckFiles(app.env, first?.id ?? "");
		expect(sourceProblems(files)).toEqual([]);
	});

	test("記事とスライドの一覧には混ぜない", async () => {
		await createWork(annStore, "theme", "海");
		const { works } = await json<{ works: unknown[] }>(ann, "/api/works");
		expect(works).toEqual([]);
	});

	test("新しいスライドは前のテーマで始まり、あとから替えられる", async () => {
		const sea = await createWork(annStore, "theme", "海");
		await createWork(annStore, "talk", "1", sea.id);
		const talk = await createWork(annStore, "talk", "2");
		expect(talk.theme_id).toBe(sea.id);
		const files = await deckFiles(app.env, talk.id);
		expect(files.map((f) => f.path)).toContain("@theme/theme.tsx");
		expect(sourceProblems(files)).toEqual([]);

		const sky = await createWork(annStore, "theme", "空");
		await ann.send("PATCH", `/api/works/${talk.id}`, { theme_id: sky.id });
		expect((await detail(ann, talk.id)).talk?.themeId).toBe(sky.id);
	});

	test("ほかの人のテーマと、テーマでない作品は選べない", async () => {
		const talk = await createWork(annStore, "talk", "1");
		const article = await createWork(annStore, "article", "2");
		const his = await createWork(bobStore, "theme", "空");
		for (const [theme_id, status] of [
			[his.id, 404],
			[article.id, 400],
		]) {
			const res = await ann.send("PATCH", `/api/works/${talk.id}`, {
				theme_id,
			});
			expect(res.status).toBe(Number(status));
		}
		await expect(createWork(annStore, "talk", "3", his.id)).rejects.toThrow();
	});

	test("使っているスライドがあると消せない", async () => {
		const sea = await createWork(annStore, "theme", "海");
		const talk = await createWork(annStore, "talk", "波の話", sea.id);
		const res = await ann.send("DELETE", `/api/works/${sea.id}`);
		expect(res.status).toBe(409);
		expect(await res.json()).toEqual({ error: "in_use", detail: "波の話" });
		await annStore.remove(talk.id);
		expect((await ann.send("DELETE", `/api/works/${sea.id}`)).status).toBe(204);
	});

	test("直すと、使っているスライドを映し直し、共有の画像を作り直す", async () => {
		const sea = await createWork(annStore, "theme", "海");
		const talk = await createWork(annStore, "talk", "波の話", sea.id);
		await ann.send("POST", `/api/works/${talk.id}/share`, {
			title: "波の話",
			description: "",
			date: null,
		});
		app.db.run("UPDATE shares SET snapshot_at = ?", [Date.now()]);
		app.edited.length = 0;
		await Bun.sleep(5);
		const before = await detail(ann, talk.id);
		expect(before.talk?.shared?.ready).toBe(true);

		await annStore.write(sea.id, "theme.css", ".stage { --fg: navy; }");
		const after = await detail(ann, talk.id);
		expect(after.updatedAt).toBeGreaterThan(before.updatedAt);
		expect(after.talk?.shared?.ready).toBe(false);
		expect(app.edited).toEqual([talk.id]);
	});

	test("題を変えただけでは、使っているスライドの画像を作り直さない", async () => {
		const sea = await createWork(annStore, "theme", "海");
		const talk = await createWork(annStore, "talk", "波の話", sea.id);
		await ann.send("POST", `/api/works/${talk.id}/share`, {
			title: "波の話",
			description: "",
			date: null,
		});
		app.db.run("UPDATE shares SET snapshot_at = ?", [Date.now()]);
		app.edited.length = 0;
		await Bun.sleep(5);
		await annStore.update(sea.id, { title: "大海原" });
		expect(app.edited).toEqual([]);
		// 作り直さないので、準備中にも戻さない
		expect((await detail(ann, talk.id)).talk?.shared?.ready).toBe(true);

		await annStore.removeFile(sea.id, "theme.css");
		expect((await detail(ann, talk.id)).talk?.shared?.ready).toBe(false);
	});

	test("テーマでない作品を渡すと、作りかけのスライドを残さない", async () => {
		const article = await createWork(annStore, "article", "1");
		await expect(createWork(annStore, "talk", "2", article.id)).rejects.toThrow(
			"theme",
		);
		await expect(createWork(annStore, "talk", "3", "")).rejects.toThrow();
		expect(await annStore.list()).toHaveLength(1);
	});

	test("使っていて消せなかったテーマは、直後に使われなくなっても、消したことにしない", async () => {
		const { id, share } = await shared();
		await createWork(annStore, "talk", "波の話", id);
		await app.bucket.put(`s/${id}/x/1.png`, "");
		// 消す文と、使っているスライドを調べる文の間に、別のテーマへ替えられた
		spyOn(annStore, "usersOfTheme").mockResolvedValue([]);
		await expect(annStore.remove(id)).rejects.toThrow();
		expect(app.bucket.objects.has(`s/${id}/x/1.png`)).toBe(true);
		expect((await shareOf(app.env, id))?.id).toBe(share);
	});

	test("はじめのテーマを書けなかったら、作りかけを残さない", async () => {
		app.db.run(
			"CREATE TRIGGER broken BEFORE INSERT ON files WHEN NEW.path = 'theme.css' BEGIN SELECT RAISE(ABORT, 'x'); END",
		);
		await expect(themesOf(annStore)).rejects.toThrow();
		app.db.run("DROP TRIGGER broken");
		const [first] = await themesOf(annStore);
		expect((await annStore.files(first?.id ?? "")).length).toBe(2);
	});

	test("入口のないテーマは、スライドとテーマのどちらでも間違いにする", async () => {
		const sea = await createWork(annStore, "theme", "海");
		const talk = await createWork(annStore, "talk", "1", sea.id);
		for (const path of ["theme.tsx", "theme.css"]) {
			await annStore.removeFile(sea.id, path);
			for (const { id } of [sea, talk]) {
				const files = reachable(await deckFiles(app.env, id));
				expect(sourceProblems(files).join()).toContain("@theme/theme.tsx");
			}
		}
	});

	test("消すのと選ぶのが重なっても、ないテーマを指すスライドは残らない", async () => {
		for (let i = 0; i < 20; i++) {
			const sea = await createWork(annStore, "theme", "海");
			const talk = await createWork(annStore, "talk", "1");
			await Promise.allSettled([
				annStore.remove(sea.id),
				annStore.update(talk.id, { theme_id: sea.id }),
			]);
			const { theme_id } = await annStore.get(talk.id);
			expect((await annStore.get(theme_id ?? "")).kind).toBe("theme");
		}
	});

	test("同時に別の項目を変えても、前の値に戻さない", async () => {
		for (let i = 0; i < 20; i++) {
			const sea = await createWork(annStore, "theme", "海");
			await Promise.all([
				annStore.update(sea.id, { title: "空" }),
				annStore.update(sea.id, { no_sharing: 1 }),
			]);
			expect(await annStore.get(sea.id)).toMatchObject({
				title: "空",
				no_sharing: 1,
			});
		}
	});

	test("テーマとスライドは、互いのファイルを読めない", async () => {
		const sea = await createWork(annStore, "theme", "海");
		const talk = await createWork(annStore, "talk", "1", sea.id);
		await annStore.write(talk.id, "secret.json", '"内緒"');
		await annStore.write(
			sea.id,
			"theme.tsx",
			'import x from "../secret.json"; export default { name: x };',
		);
		const files = await deckFiles(app.env, talk.id);
		expect(sourceProblems(files).join()).toContain("../secret.json");
		expect(reachable(files).map((f) => f.path)).not.toContain("secret.json");

		const own = { path: "talk.tsx", body: null, asset: null, error: null };
		expect(
			sourceProblems([
				{ ...own, js: 'require("./@theme/theme")' },
				{ ...own, path: "@theme/theme.tsx", js: "" },
			]).join(),
		).toContain("./@theme/theme");
		expect(
			sourceProblems([
				{ ...own, js: 'require("./@theme")' },
				{ ...own, path: "@theme/theme.tsx", js: "" },
				{ ...own, path: "@theme/index.tsx", js: "" },
			]).join(),
		).toContain("./@theme");
		await expect(annStore.write(talk.id, "@theme/a.css", "")).rejects.toThrow();
	});

	test("足りない変数を、ブラウザを使わずに知らせる", async () => {
		const sea = await createWork(annStore, "theme", "海");
		await annStore.write(
			sea.id,
			"theme.css",
			".stage { --fg: navy; /* --font: x */ }",
		);
		const first = (await checkTalk(app.env, annStore, sea)) as {
			problems: string[];
		};
		const { problems } = first;
		expect(problems.join()).toContain("--font");
		expect(problems.join()).not.toContain("--fg ");

		// 読み込んでいない CSS に書いても、足りない
		await annStore.write(sea.id, "unused.css", ".stage { --font: serif; }");
		const again = (await checkTalk(app.env, annStore, sea)) as typeof first;
		expect(again.problems.join()).toContain("--font");
		expect((await annStore.usage()).used.checks).toBe(0);
	});
});

describe("リンクから足す", () => {
	test("足すと写しになり、もとを直しても消しても変わらない", async () => {
		const { id, share } = await shared();
		const mine = await added(bob, share);
		expect((await bobStore.files(mine)).map((f) => f.path)).toEqual([
			"assets/wave.svg",
			"theme.css",
			"theme.tsx",
		]);
		const before = await css(bobStore, mine);
		await annStore.write(id, "theme.css", ".stage { --fg: red; }");
		expect(await css(bobStore, mine)).toBe(before);

		await annStore.remove(id);
		const { assets } = await detail(bob, mine);
		const image = await app.fetch(assets["assets/wave.svg"] ?? "");
		expect(await image.text()).toBe(SVG);
		expect((await detail(bob, mine)).theme?.outdated).toBe(false);
	});

	test("もとが新しくなると知らせ、もう一度足すと、同じテーマの中身が替わる", async () => {
		const { id, share } = await shared();
		const mine = await added(bob, share);
		const talk = await createWork(bobStore, "talk", "波の話", mine);
		expect((await detail(bob, mine)).theme?.outdated).toBe(false);

		await Bun.sleep(5);
		await annStore.write(id, "theme.css", ".stage { --fg: red; }");
		await annStore.removeFile(id, "assets/wave.svg");
		expect((await themes(bob)).map((t) => t.outdated)).toEqual([true]);

		expect(await added(bob, share)).toBe(mine);
		expect(await css(bobStore, mine)).toBe(".stage { --fg: red; }");
		expect((await bobStore.files(mine)).map((f) => f.path)).not.toContain(
			"assets/wave.svg",
		);
		expect((await themes(bob)).map((t) => t.outdated)).toEqual([false]);
		expect((await bobStore.get(talk.id)).theme_id).toBe(mine);
	});

	test("手を入れると自分のものになり、もとの更新で上書きされない", async () => {
		const { id, share } = await shared();
		const mine = await added(bob, share);
		await bobStore.write(mine, "theme.css", ".stage { --fg: green; }");
		await Bun.sleep(5);
		await annStore.write(id, "theme.css", ".stage { --fg: red; }");
		expect((await detail(bob, mine)).theme).toEqual({
			sourceId: null,
			outdated: false,
			sharingAllowed: true,
		});
		expect(await added(bob, share)).not.toBe(mine);
		expect(await css(bobStore, mine)).toBe(".stage { --fg: green; }");
	});

	test("もとの題や、渡していないメモが変わっても知らせない", async () => {
		const { id, share } = await shared();
		await added(bob, share);
		await annStore.update(id, { title: "大海原" });
		await annStore.write(id, "memo.md", "書き直した");
		expect((await themes(bob)).map((t) => t.outdated)).toEqual([false]);
	});

	test("途中で落ちたら、空のテーマを残さない", async () => {
		const { share } = await shared();
		await themesOf(bobStore);
		app.db.run(
			"CREATE TRIGGER broken BEFORE INSERT ON files BEGIN SELECT RAISE(ABORT, 'x'); END",
		);
		const quiet = spyOn(console, "error").mockImplementation(() => {});
		expect((await add(bob, share)).status).toBe(500);
		quiet.mockRestore();
		app.db.run("DROP TRIGGER broken");
		expect(await themes(bob)).toHaveLength(1);
	});

	test("新しくするのと手を入れるのが重なっても、書いたものを上書きしない", async () => {
		for (let i = 0; i < 20; i++) {
			const { share } = await shared();
			const mine = await added(bob, share);
			await Promise.all([
				addTheme(app.env, bobStore, share),
				bobStore.write(mine, "theme.css", ".stage { --fg: green; }"),
			]);
			expect(await css(bobStore, mine)).toBe(".stage { --fg: green; }");
		}
	});

	test("調べたあとにもとが直されるか、共有が止まったら、写さない", async () => {
		const { id, share } = await shared();
		const mine = await added(bob, share);
		const before = await css(bobStore, mine);
		const from = await annStore.get(id);
		const files = ["theme.tsx", "theme.css"];
		const cara = new Store(app.env, "cara");
		const refused = async () => {
			for (const store of [bobStore, cara]) {
				await expect(store.adopt(from, share, files)).rejects.toThrow(
					"changing",
				);
			}
			expect(await css(bobStore, mine)).toBe(before);
			expect(await bobStore.files(mine)).toHaveLength(3);
			expect(await cara.list({ kind: "theme" })).toEqual([]);
		};
		await Bun.sleep(5);
		await annStore.write(id, "theme.css", "内緒");
		await refused();

		from.updated_at = (await annStore.get(id)).updated_at;
		await ann.send("DELETE", `/api/works/${id}/share`);
		await refused();
	});

	test("もとの入口が消えている間は、前の中身を残す", async () => {
		const { id, share } = await shared();
		const mine = await added(bob, share);
		await annStore.removeFile(id, "theme.tsx");
		expect((await add(bob, share)).status).toBe(409);
		expect(await bobStore.files(mine)).toHaveLength(3);
	});

	test("作った人が足しても増えない", async () => {
		const { id, share } = await shared();
		expect(await added(ann, share)).toBe(id);
		expect((await json<SharedTheme>(ann, `/api/themes/${share}`)).mine).toBe(
			id,
		);
		expect(await themes(ann)).toHaveLength(1);
	});

	test("足したままのテーマは、共有し直せない", async () => {
		const { share } = await shared();
		const mine = await added(bob, share);
		const res = await bob.send("POST", `/api/works/${mine}/share`, {
			title: "海",
			description: "",
			date: null,
		});
		expect(res.status).toBe(400);
	});

	test("止めたリンク、スライドのリンク、ログインしていない人からは足せない", async () => {
		const { id, share } = await shared();
		expect(
			(
				await app.fetch(`${ORIGIN}/api/themes/${share}`, {
					method: "POST",
					headers: { "sec-fetch-site": "same-origin" },
				})
			).status,
		).toBe(401);
		await ann.send("DELETE", `/api/works/${id}/share`);
		expect((await add(bob, share)).status).toBe(404);
		expect((await bob.request(`/api/themes/${share}`)).status).toBe(404);

		const talk = await createWork(annStore, "talk", "波の話", id);
		await ann.send("POST", `/api/works/${talk.id}/share`, {
			title: "波の話",
			description: "",
			date: null,
		});
		const talkShare = (await shareOf(app.env, talk.id))?.id ?? "";
		expect((await add(bob, talkShare)).status).toBe(404);
	});

	test("容量が足りなければ、何も足さない", async () => {
		const { share } = await shared();
		await themesOf(bobStore);
		app.db.run("UPDATE members SET plan = 'free' WHERE user_id = 'bob'");
		const limit = 500 * 1024 * 1024;
		const talk = await createWork(bobStore, "talk", "1");
		app.db.run(
			"INSERT INTO files (work_id, path, asset, size, updated_at) VALUES (?, 'a.png', 'a/full', ?, 1)",
			[talk.id, limit],
		);
		expect((await add(bob, share)).status).toBe(507);
		expect(await themes(bob)).toHaveLength(1);
	});

	test("容量がいっぱいでも、大きくならない更新は通す", async () => {
		const { id, share } = await shared();
		const mine = await added(bob, share);
		app.db.run("UPDATE members SET plan = 'free' WHERE user_id = 'bob'");
		const talk = await createWork(bobStore, "talk", "1", mine);
		app.db.run(
			"INSERT INTO files (work_id, path, asset, size, updated_at) VALUES (?, 'a.png', 'a/full', ?, 1)",
			[talk.id, 500 * 1024 * 1024],
		);
		await annStore.write(id, "assets/wave.svg", "<svg/>");
		expect((await add(bob, share)).status).toBe(200);
	});
});

describe("共有のページ", () => {
	test("見本を閉じ込めて見せ、足すボタンを出す", async () => {
		const { share } = await shared();
		const page = await (await app.fetch(`${ORIGIN}/s/${share}/`)).text();
		expect(page).toContain(`${ORIGIN}/themes/add/${share}`);
		const sheet = await app.fetch(`${DECK}/s/${share}/?sheet`);
		const policy = sheet.headers.get("content-security-policy") ?? "";
		expect(policy).toContain("sandbox allow-scripts");
		expect(policy).not.toContain("allow-same-origin");
		const deck = await (await app.fetch(`${DECK}/s/${share}/deck.js`)).text();
		expect(deck).toContain("@theme/theme.tsx");
		expect(deck).not.toContain("内緒");
	});

	test("共有できないテーマは、止まり、許すまで共有できない", async () => {
		const { id, share } = await shared();
		const allow = (allowed: boolean) =>
			ann.send("PUT", `/api/works/${id}/sharing`, { allowed });
		const start = () =>
			ann.send("POST", `/api/works/${id}/share`, {
				title: "海",
				description: "",
				date: null,
			});
		expect((await allow(false)).status).toBe(204);
		expect((await app.fetch(`${ORIGIN}/s/${share}/`)).status).toBe(404);
		expect((await start()).status).toBe(400);
		await allow(true);
		expect((await start()).status).toBe(204);
		expect((await app.fetch(`${ORIGIN}/s/${share}/`)).status).toBe(200);
	});
});

test("アカウントを消すと、使っているテーマも残さない", async () => {
	const { share } = await shared();
	const mine = await added(bob, share);
	await createWork(bobStore, "talk", "1", mine);
	app.idSite.users.delete("bob");
	await cleanUp(app.env);
	expect(
		app.db.query("SELECT 1 FROM works WHERE user_id = 'bob'").all(),
	).toEqual([]);
	expect(app.bucket.objects.size).toBe(1);
});
