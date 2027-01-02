// スライドの共有。URL は外へ渡るので変えず、中で動くのは書いた人のコードなので閉じ込める。

import { beforeEach, describe, expect, spyOn, test } from "bun:test";
import type { WorkDetail } from "../api";
import { Store } from "../store";
import * as capture from "../talks/capture";
import { Sharing } from "../talks/embed";
import { ReleaseFiles } from "../talks/share";
import { ticket } from "../talks/ticket";
import { DECK, ORIGIN, SLIDES, TestApp } from "./harness";

const PNG = Uint8Array.of(137, 80, 78, 71);

let app: TestApp;
let store: Store;
let id: string;
let ann: Awaited<ReturnType<TestApp["device"]>>;

beforeEach(async () => {
	app = new TestApp();
	store = new Store(app.env, "ann");
	ann = await app.device("ann");
	({ id } = await store.create("talk", "焚き火"));
	await store.write(id, "talk.tsx", "export default {};");
});

const share = (over = {}) =>
	ann.send("POST", `/api/works/${id}/share`, {
		title: "焚き火の話",
		description: "火を起こす",
		date: "2026-09-29",
		...over,
	});
const stop = () => ann.send("DELETE", `/api/works/${id}/share`);
const shared = async () =>
	(
		(await (await ann.request(`/api/works/${id}`)).json()) as {
			talk: { shared: { url: string; ready: boolean } | null };
		}
	).talk.shared;
const open = async (path = "", init?: RequestInit) =>
	app.fetch(`${(await shared())?.url}${path}`, init);
/** 枠の中で動くほう */
const inside = async (path = "", init?: RequestInit) =>
	app.fetch(`${(await shared())?.url.replace(ORIGIN, DECK)}${path}`, init);

/** 画像、全文、PDF ができた状態にする */
async function ready(pages = 2) {
	const files = `s/${id}/v1`;
	for (const [name, contentType] of [
		["deck.js", "text/javascript; charset=utf-8"],
		["talk.md", "text/markdown; charset=utf-8"],
		["1.png", "image/png"],
		["2.png", "image/png"],
		["slides.pdf", "application/pdf"],
	] as const) {
		await app.env.FILES.put(`${files}/${name}`, `last ${name}`, {
			httpMetadata: { contentType },
		});
	}
	app.db.run("UPDATE shares SET files = ?, pages = ?, snapshot_at = 1", [
		files,
		pages,
	]);
}

describe("共有の URL", () => {
	test("推測できず、やめて共有し直しても変わらない", async () => {
		expect(await shared()).toBeNull();
		expect((await share()).status).toBe(204);
		const first = await shared();
		expect(first).toEqual({
			url: expect.stringMatching(
				/^https:\/\/studio\.example\.test\/s\/.{22}\/$/,
			),
			ready: false,
		});
		expect(app.started).toEqual([id]);

		const url = first?.url ?? "";
		expect((await app.fetch(url)).status).toBe(200);
		await stop();
		expect(await shared()).toBeNull();
		for (const u of [url, `${url}2/`, `${url}og.png`]) {
			expect((await app.fetch(u)).status).toBe(404);
			expect((await app.fetch(u.replace(ORIGIN, DECK))).status).toBe(404);
		}
		expect(
			(await app.fetch(`${url.replace(ORIGIN, DECK)}deck.js`)).status,
		).toBe(404);
		await share();
		expect((await shared())?.url).toBe(url);
	});

	test("やめると、作った画像や PDF も消す", async () => {
		await share();
		await ready();
		await stop();
		expect([...app.bucket.objects.keys()]).toEqual([]);
	});

	test.each([
		["", "text/html; charset=utf-8"],
		["2/", "text/html; charset=utf-8"],
		["talk.md", "text/markdown; charset=utf-8"],
		["slides.pdf", "application/pdf"],
		["og.png", "image/png"],
		["2/og.png", "image/png"],
	])("%s を開ける。検索には出さない", async (path, type) => {
		await share();
		await ready();
		const res = await open(path);
		expect(res.status).toBe(200);
		expect(res.headers.get("content-type")).toBe(type);
		expect(res.headers.get("x-robots-tag")).toBe("noindex");
		expect(res.headers.get("x-content-type-options")).toBe("nosniff");
	});

	test.each(["none", "0/", "2/none", "deck.js", "1.png", "2/3/"])(
		"%s は 404",
		async (path) => {
			await share();
			await ready();
			expect((await open(path)).status).toBe(404);
		},
	);

	test("最後の / がなければ足す", async () => {
		await share();
		await ready();
		const url = (await shared())?.url ?? "";
		for (const [from, to] of [
			[url.slice(0, -1), url],
			[`${url}2`, `${url}2/`],
		] as const) {
			const res = await app.fetch(from);
			expect([res.status, res.headers.get("location")]).toEqual([302, to]);
		}
	});

	test("リンクを貼ったときの題と画像は、そのページのもの", async () => {
		await share();
		expect(await (await open()).text()).not.toContain("og:image");
		await ready();
		const url = (await shared())?.url;
		const html = await (await open("2/")).text();
		expect(html).toContain(`content="${url}2/og.png"`);
		expect(html).toContain("焚き火の話 (2 / 2)");
		expect(await (await open("2/og.png")).text()).toBe("last 2.png");
	});

	test("画像ができる前に増えたページも開け、全体の題と画像を出す", async () => {
		await share();
		await ready();
		const res = await open("9/");
		expect(res.status).toBe(200);
		const html = await res.text();
		expect(html).toContain(`content="${(await shared())?.url}og.png"`);
		expect(html).not.toContain("9 / 2");
	});

	test("読む人の言語に合わせる", async () => {
		await share();
		const title = async (language: string) =>
			(await open("", { headers: { "accept-language": language } })).text();
		expect(await title("ja,en;q=0.8")).toContain("全画面");
		expect(await title("en-US")).toContain("Full screen");
	});

	test("動かないコードと、記事は共有できない", async () => {
		await store.write(id, "talk.tsx", "export default (");
		expect((await share()).status).toBe(400);
		({ id } = await store.create("article", "薪"));
		expect((await share()).status).toBe(400);
	});
});

describe("閉じ込め", () => {
	/** 閉じ込めて配るところの、すべての種類の URL */
	async function everything() {
		const ann = await app.device("ann");
		const { talk } = (await (
			await ann.request(`/api/works/${id}`)
		).json()) as WorkDetail;
		await store.write(id, "assets/a.svg", "<svg/>");
		await store.putAsset(id, "assets/a.png", PNG);
		const { assets } = (await (
			await ann.request(`/api/works/${id}`)
		).json()) as WorkDetail;
		const share = talk?.shared?.url.replace(ORIGIN, DECK) ?? "";
		return [
			share,
			`${share}2/`,
			`${share}?last`,
			`${share}deck.js`,
			`${share}deck.js?last`,
			talk?.draftUrl ?? "",
			`${talk?.draftUrl}?presenter`,
			`${talk?.draftUrl}deck.js`,
			...Object.values(assets),
		];
	}

	test("書いた人のコードと画像は、何を返すときも、アプリと別のサイトとして扱わせる", async () => {
		await share();
		await ready();
		const urls = await everything();
		expect(urls).toHaveLength(10);
		for (const url of [...urls, `${DECK}/none`, `${DECK}/s/none/`]) {
			for (const method of ["GET", "HEAD", "POST"]) {
				const res = await app.fetch(url, { method });
				const policy = res.headers.get("content-security-policy") ?? "";
				const sandbox = policy
					.split(";")
					.map((d) => d.trim())
					.filter((d) => d.startsWith("sandbox"));
				expect([url, method, sandbox.length]).toEqual([url, method, 1]);
				expect(sandbox[0]).not.toMatch(/same-origin|top-navigation|forms/);
				expect(res.headers.getSetCookie()).toEqual([]);
			}
		}
		for (const url of urls) expect((await app.fetch(url)).status).toBe(200);
	});

	test("閉じ込めた所から読めるのは、作品の置き場所と動かす部品だけ", async () => {
		await share();
		const policy = (await inside()).headers.get("content-security-policy");
		const sources = (policy ?? "")
			.split(/[ ;]+/)
			.filter((s) => s.startsWith(ORIGIN));
		expect(new Set(sources)).toEqual(
			new Set([`${DECK}/`, `${DECK}/a/`, `${ORIGIN}/_stage/`, ORIGIN]),
		);
		expect(policy).toContain(`frame-ancestors ${ORIGIN} ${SLIDES};`);
		expect(policy).not.toMatch(/'self'|unsafe-eval|script-src[^;]*unsafe/);
	});

	test("外側のページには、書いた人のコードを入れない", async () => {
		await share();
		const detail = (await (
			await ann.request(`/api/works/${id}`)
		).json()) as WorkDetail;
		for (const url of [detail.talk?.shared?.url, detail.talk?.playUrl]) {
			const res = await app.fetch(url ?? "");
			const policy = res.headers.get("content-security-policy") ?? "";
			expect(policy).toContain(`script-src ${ORIGIN}/_stage/frame.js;`);
			expect(policy).toContain(`frame-src ${DECK}/;`);
			expect(policy).toContain("frame-ancestors 'none'");
			expect(res.headers.get("cross-origin-opener-policy")).toBe("same-origin");
			const html = await res.text();
			expect(html).not.toContain("deck.js");
			expect(html).toMatch(
				/<iframe [^>]*sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox"/,
			);
		}
	});

	test("中身だけを直接開いた人は、共有のページへ送る", async () => {
		await share();
		const res = await inside("2/", {
			headers: { "sec-fetch-dest": "document" },
		});
		expect(res.status).toBe(302);
		expect(res.headers.get("location")).toBe(`${(await shared())?.url}2/`);
	});

	test("題に HTML を書いても、そのまま文字として出す", async () => {
		await share({ title: '"><script>alert(1)</script>' });
		expect(await (await open()).text()).not.toContain("<script>alert");
	});

	test("外に渡す PDF は、本人だけの URL では撮らない", async () => {
		await share();
		const opened: string[] = [];
		const spy = spyOn(capture, "withShots").mockImplementation((async (
			_env: unknown,
			url: string,
		) => opened.push(url)) as never);
		const data = new Map([["workId", id]]);
		await new ReleaseFiles(
			{
				storage: {
					get: async (key: string) => data.get(key),
					delete: async (key: string) => data.delete(key),
				},
			} as never,
			app.env,
		).alarm();
		spy.mockRestore();
		const url = (await shared())?.url.replace(ORIGIN, DECK) ?? "";
		expect(opened).toEqual([url]);
		// 撮影のブラウザは、共有のページへ送らずに中身を見せる
		const headers = { "sec-fetch-dest": "document" };
		const res = await app.fetch(`${url}?shot=all`, { headers });
		expect(res.status).toBe(200);
		expect(await res.text()).not.toContain("/p/");
	});

	test("PDF と全文は、このサイトの一部としては動かさない", async () => {
		await share({ title: "火 (1)/\n「話」" });
		await ready();
		const pdf = await open("slides.pdf");
		expect(pdf.headers.get("content-disposition")).toMatch(
			/^attachment; filename="slides\.pdf"; filename\*=UTF-8''[\w%.-]+\.pdf$/,
		);
		expect(
			(await open("talk.md")).headers.get("content-security-policy"),
		).toMatch(/^default-src 'none';.* sandbox$/);
	});

	test("読むだけで、書き込みは受け付けない", async () => {
		await share();
		for (const method of ["POST", "PUT", "DELETE"]) {
			expect((await open("", { method })).status).toBe(405);
			expect((await inside("", { method })).status).toBe(405);
		}
	});
});

describe("直したときの反映", () => {
	test("直すとすぐに変わり、使っていないファイルは出さない", async () => {
		await share();
		await store.write(
			id,
			"talk.tsx",
			"import './talk.css'; import a from './scenes/a'; export default { a };",
		);
		await store.write(id, "scenes/a.tsx", "export default 1;");
		await store.write(id, "talk.css", "p { background: url('./bg.png') }");
		await store.putAsset(id, "bg.png", PNG);
		await store.write(id, "materials.md", "外に出さない話");
		await store.write(id, "notes.txt", "使っていない控え");
		await store.write(id, "draft.tsx", "export default '下書き';");
		const deck = await (await inside("deck.js")).text();
		for (const used of ["scenes/a.tsx", "talk.css", "bg.png"]) {
			expect(deck).toContain(`"${used}"`);
		}
		expect(deck).not.toMatch(/外に出さない話|使っていない控え|下書き/);
	});

	test("書きかけで動かないときは、前に動いた版を見せる", async () => {
		await share();
		await ready();
		await store.write(id, "talk.tsx", "export default (");
		expect(await (await inside("deck.js")).text()).toBe("last deck.js");
		await store.write(id, "talk.tsx", "export default {};");
		expect(await (await inside("deck.js")).text()).toContain("talk.tsx");
		// 開いてみて動かなかったとき、枠の外が頼む
		expect(await (await inside("?last")).text()).toContain(
			"deck.js?lang=en&#38;last",
		);
		expect(await (await inside("deck.js?last")).text()).toBe("last deck.js");
	});

	test("共有中だけ、画像と PDF の作り直しを頼む", async () => {
		await store.write(id, "a.md", "1");
		expect(app.edited).toEqual([]);
		await share();
		app.edited = [];
		await store.write(id, "a.md", "2");
		await store.update(id, { date: "2026-10-01" });
		await store.removeFile(id, "a.md");
		expect(app.edited).toEqual([id, id, id]);
		await stop();
		await store.write(id, "a.md", "3");
		expect(app.edited).toHaveLength(3);
	});
});

describe("画像と PDF を作る", () => {
	const storage = () => {
		const data = new Map<string, unknown>([["workId", id]]);
		return {
			data,
			alarm: 0,
			get: async (key: string) => data.get(key),
			put: async (key: string | object, value?: unknown) => {
				const all = typeof key === "string" ? { [key]: value } : key;
				for (const [k, v] of Object.entries(all)) data.set(k, v);
			},
			delete: async (key: string) => data.delete(key),
			async setAlarm(at: number) {
				this.alarm = at;
			},
		};
	};
	const maker = (held = storage()) => ({
		held,
		files: new ReleaseFiles({ storage: held } as never, app.env),
	});
	const shots = (title: string) =>
		({
			talk: {
				title,
				description: "",
				scenes: [{ id: "a", title: "a", steps: 2, notes: [] }],
			},
			texts: async () => [],
			shoot: async () => btoa("png"),
			pdf: async () => new Uint8Array([1]),
		}) as never;
	const browser = (run: (use: (s: never) => Promise<unknown>) => unknown) =>
		spyOn(capture, "withShots").mockImplementation((async (
			_env: unknown,
			_url: unknown,
			use: (s: never) => Promise<unknown>,
		) => run(use)) as never);

	test("新しい題とページ数に替え、前の画像を消す", async () => {
		await share();
		await ready();
		const spy = browser((use) => use(shots("新しい題")));
		await maker().files.alarm();
		spy.mockRestore();
		expect(await (await open("2/")).text()).toContain("新しい題 (2 / 2)");
		const keys = [...app.bucket.objects.keys()];
		expect(keys).toHaveLength(5);
		expect(keys.some((k) => k.startsWith(`s/${id}/v1/`))).toBe(false);
	});

	test("直したあと、作り直すまでは、まだとする", async () => {
		await share();
		const isReady = async () => (await shared())?.ready;
		expect(await isReady()).toBe(false);
		const spy = browser((use) => use(shots("題")));
		await maker().files.alarm();
		expect(await isReady()).toBe(true);
		await Bun.sleep(2);
		await store.write(id, "talk.tsx", "export default { a: 1 };");
		expect(await isReady()).toBe(false);
		await Bun.sleep(2);
		await maker().files.alarm();
		spy.mockRestore();
		expect(await isReady()).toBe(true);
	});

	test("題が文字でなければ、前の題を使う", async () => {
		await share();
		const spy = browser((use) => use(shots(undefined as never)));
		await maker().files.alarm();
		spy.mockRestore();
		expect(await (await open()).text()).toContain("<title>焚き火の話<");
	});

	test("動かないコードなら、やり直さずに前のものを残す", async () => {
		await share();
		await ready();
		const spy = browser(() => {
			throw new capture.DeckError("x is not defined");
		});
		await maker().files.alarm();
		spy.mockRestore();
		expect(await (await open("og.png")).text()).toBe("last 1.png");
	});

	test("撮っている間に共有をやめたら、何も残さない", async () => {
		await share();
		const spy = browser(async (use) => {
			await stop();
			await use(shots("題"));
		});
		await maker().files.alarm();
		spy.mockRestore();
		expect([...app.bucket.objects.keys()]).toEqual([]);
		expect(await shared()).toBeNull();
	});

	test("直している間は待つが、30 分より先には延ばさない", async () => {
		const { files, held } = maker();
		const now = spyOn(Date, "now");
		const at = (minute: number) => {
			now.mockReturnValue(minute * 60_000);
			return files.edited(id).then(() => held.alarm / 60_000);
		};
		expect(await at(0)).toBe(5);
		expect(await at(3)).toBe(8);
		expect(await at(28)).toBe(30);
		now.mockRestore();
	});
});

describe("ほかのサイトの URL で見せる", () => {
	const SITE = { root: `${SLIDES}/fire/`, name: "slides" };
	const shareId = async () => (await shared())?.url.split("/").at(-2) ?? "";
	const page = async (rest: string) =>
		new Sharing({} as never, app.env).page(
			new Request(SITE.root + rest),
			await shareId(),
			rest,
			SITE,
		);

	test("リンクの題、画像、送った先はそのサイトの URL になり、検索に出す", async () => {
		await share();
		await ready();
		const res = await page("");
		const html = (await res?.text()) ?? "";
		expect(res?.headers.get("x-robots-tag")).toBeNull();
		expect(html).not.toContain("noindex");
		expect(html).toContain(`rel="canonical" href="${SITE.root}"`);
		expect(html).toContain(`${SITE.root}og.png`);
		expect(html).toContain(`data-url="${SITE.root}talk.md"`);
		expect(html).toContain(`"root":"${SITE.root}"`);
		expect(html).not.toContain(`${ORIGIN}/s/`);
		expect(await (await page("2/og.png"))?.text()).toBe("last 2.png");
		expect((await page("fire.pdf"))?.headers.get("content-type")).toBe(
			"application/pdf",
		);
		const text = `- URL: ${ORIGIN}/s/${await shareId()}/`;
		await app.env.FILES.put(`s/${id}/v1/talk.md`, text);
		expect(await (await page("talk.md"))?.text()).toBe(`- URL: ${SITE.root}`);
		// ページごとの URL は、全体の URL にまとめる
		expect(await (await page("2/"))?.text()).toContain("noindex");
	});

	test("スライドを閉じ込めたまま、そのサイトにだけ映させる", async () => {
		await share();
		const policy = (await inside()).headers.get("content-security-policy");
		expect(policy).toContain(`frame-ancestors ${ORIGIN} ${SLIDES};`);
		expect(policy).toContain("sandbox allow-scripts");
		expect(policy).not.toContain("allow-same-origin");
		const draft = await app.fetch(
			`${DECK}/p/${await ticket(await store.get(id))}/`,
		);
		expect(draft.status).toBe(200);
		expect(draft.headers.get("content-security-policy")).toContain(
			`frame-ancestors ${ORIGIN};`,
		);
	});

	test("共有を止めると、開けなくなり、一覧にも入らない", async () => {
		await share();
		const shareKey = await shareId();
		const sharing = new Sharing({} as never, app.env);
		expect(await sharing.list([shareKey, "none"])).toEqual([
			{ id: shareKey, title: "焚き火の話", description: "火を起こす" },
		]);
		await stop();
		expect(await sharing.list([shareKey])).toEqual([]);
		expect(
			await sharing.page(new Request(SITE.root), shareKey, "", SITE),
		).toBeNull();
	});
});
