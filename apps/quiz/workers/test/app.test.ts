import { afterEach, beforeEach, describe, expect, spyOn, test } from "bun:test";
import {
	applyChange,
	type Change,
	EMPTY_STATE,
	type StudyState,
} from "../../app/lib/changes";
import { RULES } from "../../app/lib/progress";
import { Device, ID_ORIGIN, ORIGIN, TestApp } from "./harness";

const A = "a@example.com";
const B = "b@example.com";
const OK = `${ORIGIN}/account#logged-in`;
const FAILED = `${ORIGIN}/account#login-failed`;

let app: TestApp;
let device: Device;
let log: { mockRestore(): void };
beforeEach(() => {
	app = new TestApp();
	device = new Device(app);
	log = spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => log.mockRestore());

const answer = (id: string, questionId = "art-001") => ({
	id: `change-${id}`,
	type: "answer",
	questionId,
	correct: true,
	at: 1_800_000_000_000,
	day: "2027-01-15",
});

const sync = (
	from: Device,
	changes: unknown[] = [],
	revision?: number,
	user = A,
	rules: number | undefined = RULES,
) =>
	from.post("/api/sync", {
		accountId: `id-of-${user}`,
		revision,
		rules,
		changes,
	});

const me = async (from = device) =>
	((await (await from.request("/api/me")).json()) as { account: unknown })
		.account;

describe("ログイン", () => {
	test("PKCE と state を付けてアカウントのサイトへ送り、戻るとログイン中になる", async () => {
		const res = await device.request("/auth/login");
		const url = new URL(res.headers.get("location") ?? "");
		expect(url.origin + url.pathname).toBe(`${ID_ORIGIN}/oauth/authorize`);
		expect(url.searchParams.get("client_id")).toBe(
			`${ORIGIN}/oauth/client.json`,
		);
		expect(url.searchParams.get("code_challenge_method")).toBe("S256");
		expect(url.searchParams.get("resource")).toBe(`${ORIGIN}/api`);

		expect(await me()).toBeNull();
		expect(await device.login(A)).toBe(OK);
		expect(await me()).toEqual({ id: `id-of-${A}`, email: A });
	});

	test("英語の画面から始めたら、英語の画面に戻る", async () => {
		expect(await device.login(A, {}, "/auth/login?lang=en")).toBe(
			`${ORIGIN}/en/account#logged-in`,
		);
	});

	test.each([
		["/report/abc.d?a=1&b=%2F", "/report/abc.d?a=1&b=%2F"],
		["https://evil.example/", "/account"],
		["//evil.example/", "/account"],
		["/\\evil.example/", "/account"],
		["/.//evil.example/", "/account"],
		["javascript:alert(1)", "/account"],
		[`/${"a".repeat(3000)}`, "/account"],
	])("%s から始めたら %s に戻る", async (returnTo, expected) => {
		const query = new URLSearchParams({ return_to: returnTo });
		expect(await device.login(A, {}, `/auth/login?${query}`)).toBe(
			`${ORIGIN}${expected}#logged-in`,
		);
	});

	test("2 つのタブで同時にログインしても、それぞれ始めた画面に戻る", async () => {
		const stats = await device.startLogin("/auth/login?return_to=/stats");
		const review = await device.startLogin("/auth/login?return_to=/review");
		expect(await device.finishLogin(A, stats)).toBe(
			`${ORIGIN}/stats#logged-in`,
		);
		expect(await device.finishLogin(A, review)).toBe(
			`${ORIGIN}/review#logged-in`,
		);
		expect(await me()).not.toBeNull();
	});

	test("途中でやめたログインの cookie は積もらず、新しいものが残る", async () => {
		for (let i = 0; i < 10; i++) await device.request("/auth/login");
		expect(device.cookies.size).toBe(4);
		expect(await device.login(A)).toBe(OK);
	});

	test("公開している文書の戻り先は、送り出すときの戻り先と同じ", async () => {
		const res = await device.request("/oauth/client.json");
		expect(res.headers.get("cache-control")).toBe("public, max-age=3600");
		const doc = (await res.json()) as Record<string, unknown>;
		const start = await device.request("/auth/login");
		const { searchParams } = new URL(start.headers.get("location") ?? "");
		expect(doc.client_id).toBe(searchParams.get("client_id"));
		expect(doc.redirect_uris).toEqual([searchParams.get("redirect_uri")]);
	});

	test("自分で始めていないログインや、別の発行元からの戻りは受け取らない", async () => {
		expect(await device.login(A, { state: "forged" })).toBe(FAILED);
		expect(await device.login(A, { iss: "https://evil.example" })).toBe(FAILED);
		expect(await device.login("unknown@example.com")).toBe(FAILED);
		const other = new Device(app);
		const res = await other.request(
			`/auth/callback?code=${A}&state=x&iss=${ID_ORIGIN}`,
		);
		expect(res.headers.get("location")).toBe(FAILED);
		expect(await me()).toBeNull();
	});

	test("トークンも平文のセッションも、ブラウザや保存領域に出さない", async () => {
		await device.login(A);
		const cookie = device.cookies.get("__Host-session") ?? "";
		expect(cookie).not.toBe("");
		expect([...device.cookies.values()].join()).not.toContain("access-");
		expect([...app.sessions.objects.keys()]).not.toContain(cookie);
	});

	test("アクセストークンが切れたら、同時に来ても 1 回だけ更新する", async () => {
		await device.login(A);
		app.idSite.access.clear();
		const accounts = await Promise.all([me(), me(), me()]);
		expect(accounts.every((a) => a !== null)).toBe(true);
		expect(
			app.idSite.requests.filter((r) => r.has("refresh_token")),
		).toHaveLength(1);
	});

	test("アカウントのサイトで取り消されたら、ログインが切れる", async () => {
		await device.login(A);
		app.idSite.access.clear();
		app.idSite.refresh.clear();
		expect(await me()).toBeNull();
		expect((await sync(device)).status).toBe(401);
	});

	test("アカウントのサイトが落ちているだけなら、ログインを切らない", async () => {
		await device.login(A);
		const { access } = app.idSite;
		app.idSite.access = new Map();
		app.env.ID_SITE.fetch = async () => new Response("down", { status: 503 });
		expect((await device.request("/api/me")).status).toBe(500);
		app.idSite.access = access;
		expect(await me()).not.toBeNull();
	});

	test("トークンの更新を待つ間にログアウトしたら、ログインは復活しない", async () => {
		await device.login(A);
		const other = new Device(app);
		other.cookies = new Map(device.cookies);
		app.idSite.access.clear();
		const { fetch } = app.idSite;
		app.env.ID_SITE.fetch = async (request) => {
			const body = await request.clone().text();
			const res = await fetch(request);
			if (body.includes("grant_type=refresh_token")) {
				await other.post("/api/signout", {});
			}
			return res;
		};
		expect(await me()).toBeNull();
		expect(await me()).toBeNull();
		expect(app.idSite.refresh.size).toBe(0);
	});

	test("使うたびに期限が延び、30 日使わなければ切れる", async () => {
		await device.login(A);
		const session = [...app.sessions.objects.values()][0];
		const DAY = 24 * 60 * 60 * 1000;
		const daysLeft = () =>
			Math.round(((session?.storage.alarm ?? 0) - Date.now()) / DAY);
		expect(daysLeft()).toBe(30);
		if (session) session.storage.alarm = Date.now() + 5 * DAY;
		await me();
		expect(daysLeft()).toBe(30);

		await session?.object.alarm();
		expect(session?.storage.data.size).toBe(0);
		expect(await me()).toBeNull();
	});

	test("ログインし直すと、前のログインは使えなくなる", async () => {
		await device.login(A);
		const old = new Device(app);
		old.cookies = new Map(device.cookies);
		await device.login(B);
		expect(await me(old)).toBeNull();
		expect(await me()).toMatchObject({ email: B });
	});

	test("送り主を示すヘッダがなければ、Origin で確かめる", async () => {
		await device.login(A);
		const signOut = (origin?: string) =>
			device.post(
				"/api/signout",
				{},
				{
					"sec-fetch-site": "",
					...(origin ? { origin } : {}),
				},
			);
		expect((await signOut()).status).toBe(403);
		expect((await signOut("https://evil.example")).status).toBe(403);
		expect(await me()).not.toBeNull();
		expect((await signOut(ORIGIN)).status).toBe(200);
	});

	test("ログアウトすると、トークンを取り消して cookie を消す", async () => {
		await device.login(A);
		expect((await device.post("/api/signout", {})).status).toBe(200);
		expect(device.cookies.size).toBe(0);
		expect(app.idSite.refresh.size).toBe(0);
	});
});

describe("同期", () => {
	test("2 台の端末の解答が足し合わさり、同じ変更が 2 度届いても 1 度だけ数える", async () => {
		const phone = new Device(app);
		await device.login(A);
		await phone.login(A);
		await sync(device, [answer("pc-00001")]);
		await sync(phone, [answer("phone-01")]);
		const res = await sync(phone, [answer("phone-01")]);
		const { state, revision } = (await res.json()) as {
			revision: number;
			state: { progress: { records: Record<string, { seen: number }> } };
		};
		expect(revision).toBe(2);
		expect(state.progress.records["art-001"].seen).toBe(2);
	});

	test("版が合っていれば、成績の全体は返さない", async () => {
		await device.login(A);
		expect(await (await sync(device, [answer("pc-00001")], 0)).json()).toEqual({
			revision: 1,
		});
		expect(await (await sync(device, [], 1)).json()).toEqual({ revision: 1 });
		expect(await (await sync(device, [], 0)).json()).toHaveProperty("state");
	});

	test("計算の古い画面には、同じ版でも成績の全体を返す", async () => {
		await device.login(A);
		await sync(device, [{ ...answer("answer-1"), correct: false }]);
		for (const id of ["answer-2", "answer-3"]) {
			await sync(device, [answer(id)]);
		}
		const res = await sync(device, [], 3, A, RULES - 1);
		const { state } = (await res.json()) as { state: StudyState };
		expect(state.progress.records["art-001"].streak).toBe(1);
	});

	test("読めない変更は捨て、端末が合わせられるように成績の全体を返す", async () => {
		await device.login(A);
		const res = await sync(device, [{ type: "answer" }, answer("pc-00001")], 0);
		expect(await res.json()).toHaveProperty("state.progress.records.art-001");
	});

	test("他人の成績には届かない", async () => {
		await device.login(A);
		await sync(device, [answer("pc-00001")]);
		const other = new Device(app);
		await other.login(B);
		expect((await sync(other, [], undefined, A)).status).toBe(409);
		const mine = await sync(other, [], undefined, B);
		expect(await mine.json()).toMatchObject({
			state: { progress: { records: {} } },
		});
	});

	test("ログインしていない、他のサイトから、多すぎる、大きすぎる依頼を断る", async () => {
		expect((await sync(device)).status).toBe(401);
		await device.login(A);
		for (const site of ["same-site", "cross-site"]) {
			const headers = { "sec-fetch-site": site };
			const res = await device.post("/api/sync", {}, headers);
			expect(res.status).toBe(403);
			expect((await device.post("/api/signout", {}, headers)).status).toBe(403);
		}
		const many = Array.from({ length: 101 }, (_, i) => answer(`many-${i}`));
		expect((await sync(device, many)).status).toBe(400);
		expect((await sync(device, ["x".repeat(2_000_001)])).status).toBe(413);
		app.limited = true;
		expect((await sync(device)).status).toBe(429);
	});

	test("どの種類の変更も、端末で当てたのと同じ成績になる", async () => {
		await device.login(A);
		const changes = [
			{
				type: "answer",
				questionId: "art-001",
				correct: false,
				at: 5,
				day: "2027-01-01",
			},
			{
				type: "answer",
				questionId: "art-002",
				correct: true,
				at: 6,
				day: "2027-01-01",
			},
			{
				type: "session",
				session: { at: 7, mode: "mock", total: 2, correct: 1 },
			},
			{ type: "bookmark", questionId: "art-001", on: true },
			{ type: "bookmark", questionId: "art-002", on: true },
			{ type: "bookmark", questionId: "art-002", on: false },
			{
				type: "goal",
				goal: { target: 400, daily: 20, examDate: "2027-02-07" },
			},
			{
				type: "import",
				goal: null,
				progress: {
					records: {
						"art-001": {
							seen: 2,
							correct: 2,
							streak: 2,
							missed: false,
							first: true,
							lastAt: 1,
						},
					},
					sessions: [{ at: 1, mode: "quick", total: 10, correct: 9 }],
					bookmarks: ["art-003"],
					days: { "2026-12-31": { seen: 2, correct: 2 } },
				},
			},
		] satisfies Change[];
		const res = await sync(
			device,
			changes.map((c, i) => ({ ...c, id: `change-${i}` })),
		);
		const { state } = (await res.json()) as { state: StudyState };
		const expected = changes.reduce(applyChange, EMPTY_STATE);
		expect(state).toEqual(expected);
		expect(expected).toEqual({
			goal: { target: 400, daily: 20, examDate: "2027-02-07" },
			progress: {
				records: {
					"art-001": {
						seen: 3,
						correct: 2,
						streak: 0,
						missed: true,
						first: true,
						lastAt: 5,
						day: "2027-01-01",
					},
					"art-002": {
						seen: 1,
						correct: 1,
						streak: 1,
						missed: false,
						first: true,
						lastAt: 6,
						day: "2027-01-01",
					},
				},
				sessions: [
					{ at: 7, mode: "mock", total: 2, correct: 1 },
					{ at: 1, mode: "quick", total: 10, correct: 9 },
				],
				bookmarks: ["art-001", "art-003"],
				days: {
					"2027-01-01": { seen: 2, correct: 1 },
					"2026-12-31": { seen: 2, correct: 2 },
				},
			},
		});
	});

	test("保存できる大きさを超える変更は断り、それまでの成績は残す", async () => {
		await device.login(A);
		await sync(device, [answer("pc-00001")]);
		const records = Object.fromEntries(
			Array.from({ length: 20_000 }, (_, i) => [
				`q-${i}`,
				{ seen: 1, correct: 1, streak: 1, missed: false, lastAt: 1 },
			]),
		);
		const huge = {
			id: "huge-0001",
			type: "import",
			goal: null,
			progress: { records },
		};
		// 1 回分は受け取れる大きさで、足すと保存できない大きさになる
		expect(JSON.stringify(huge).length).toBeLessThan(2_000_000);
		const more = { ...huge, id: "huge-0002" };
		more.progress = {
			records: Object.fromEntries(
				Object.entries(records).map(([k, v]) => [`more-${k}`, v]),
			),
		};
		expect((await sync(device, [huge])).status).toBe(200);
		expect((await sync(device, [more])).status).toBe(413);
		const res = await sync(device);
		const { state } = (await res.json()) as { state: StudyState };
		expect(Object.keys(state.progress.records)).toHaveLength(20_001);
	});

	test("形の崩れた依頼では落ちず、制限の仕組みが落ちても同期は止めない", async () => {
		await device.login(A);
		for (const body of ["", "{", "null", "1", "[]"]) {
			const res = await device.request("/api/sync", { method: "POST", body });
			expect(res.status).toBeWithin(400, 410);
			const stats = await device.request("/api/answers", {
				method: "POST",
				body,
			});
			expect(stats.status).toBe(400);
		}
		app.env.RL_CLIENT.limit = async () => {
			throw new Error("down");
		};
		expect((await sync(device, [answer("pc-00001")])).status).toBe(200);
	});

	test("成績やアカウントの入った応答を、ブラウザや途中の機器に残させない", async () => {
		await device.login(A);
		const responses = [
			await device.request("/api/me"),
			await sync(device, [answer("pc-00001")]),
			await new Device(app).post("/api/sync", {}),
		];
		expect(responses.map((r) => r.headers.get("Cache-Control"))).toEqual(
			responses.map(() => "no-store"),
		);
	});

	test("アカウントが削除されたら、週に 1 回の確認で成績も消える", async () => {
		await device.login(A);
		await sync(device, [answer("pc-00001")]);
		const study = app.study.objects.get(`id-of-${A}`);
		expect(study?.storage.alarm).not.toBeNull();
		await study?.object.alarm();
		expect(study?.storage.data.size).toBe(2);
		expect(study?.storage.alarm).not.toBeNull();

		app.idSite.users.delete(A);
		await study?.object.alarm();
		expect(study?.storage.data.size).toBe(0);
		expect(study?.storage.alarm).toBeNull();
	});
});
