// どの経路にもそろって要る守り。経路を足したときに、付け忘れを見つける。

import { afterEach, beforeEach, describe, expect, spyOn, test } from "bun:test";
import { ROUTES } from "../routes";
import { Browser, codeOf, TestApp } from "./harness";

const EMAIL = "owner@example.com";
const PASSWORD = "correct horse 1";

/** ログインしていなくても使える経路。ここにないものは、すべてログインが要る */
const PUBLIC = [
	"POST /api/signup",
	"POST /api/signin",
	"POST /api/signout",
	"POST /api/reset/request",
	"POST /api/reset/confirm",
	"POST /api/verify/confirm",
	"POST /api/verify/resend",
	"GET /api/config",
	"POST /api/passkeys/signin/options",
	"POST /api/passkeys/signin/verify",
	"GET /verify",
	"GET /verify-email-change",
	"GET /oauth/start/google",
	"GET /oauth/callback/google",
];
/** URL に ID が入る経路 */
const WITH_ID = [
	"POST /api/sessions/x/revoke",
	"POST /api/connections/x/revoke",
	"DELETE /api/passkeys/x",
];
const ALL = Object.entries(ROUTES).flatMap(([path, methods]) =>
	Object.keys(methods).map((method) => `${method} ${path}`),
);
const PRIVATE = [...ALL.filter((r) => !PUBLIC.includes(r)), ...WITH_ID];

let app: TestApp;
let owner: Browser;
let logs: ReturnType<typeof spyOn>[];

beforeEach(async () => {
	app = new TestApp();
	owner = new Browser(app);
	logs = [spyOn(console, "log"), spyOn(console, "error")].map((s) =>
		s.mockImplementation(() => {}),
	);
	await owner.signup(EMAIL, PASSWORD);
	await owner.get(app.lastLink());
	await owner.signin(EMAIL, PASSWORD);
});
afterEach(() => {
	for (const s of logs) s.mockRestore();
});

function call(browser: Browser, route: string, body: unknown = {}) {
	const [method = "", path = ""] = route.split(" ");
	return method === "GET"
		? browser.get(path)
		: browser.send(path, body, method);
}

const snapshot = () =>
	["users", "sessions", "passkeys", "avatars"].map((table) =>
		app.db.query(`SELECT * FROM ${table}`).all(),
	);

test("公開の経路の一覧に、もうない経路が残っていない", () => {
	expect(PUBLIC.filter((r) => !ALL.includes(r))).toEqual([]);
});

describe("ログインが要る経路", () => {
	test.each(PRIVATE)("%s は、ログインしていない人を断る", async (route) => {
		const before = snapshot();
		const res = await call(new Browser(app), route);
		expect(res.status).toBe(401);
		expect(await codeOf(res)).toBe("unauthenticated");
		expect(snapshot()).toEqual(before);
	});

	test.each(PRIVATE)("%s は、期限の切れたログインを断る", async (route) => {
		app.db.exec("UPDATE sessions SET expires_at = 1");
		expect((await call(owner, route)).status).toBe(401);
		expect(app.db.query("SELECT * FROM sessions").all()).toEqual([]);
	});
});

describe("重要な操作は、サインインから時間が経っていたらやり直させる", () => {
	test.each([
		["POST /api/account/email", { newEmail: "new@example.com" }],
		["DELETE /api/account", { confirmEmail: EMAIL }],
		["POST /api/passkeys/register/options", {}],
		["POST /api/passkeys/register/verify", { response: {} }],
		["DELETE /api/passkeys/x", {}],
	])("%s", async (route, body) => {
		const sent = app.mails.length;
		app.ageSessions(11 * 60 * 1000);
		const res = await call(owner, route, body);
		expect(res.status).toBe(403);
		expect(await codeOf(res)).toBe("reauth_required");
		expect(app.user(EMAIL)).not.toBeNull();
		expect(app.mails).toHaveLength(sent);
	});
});

describe("変更の経路は、ほかのサイトから送れない", () => {
	test.each([...ALL, ...WITH_ID].filter((r) => !r.startsWith("GET ")))(
		"%s",
		async (route) => {
			const [method = "", path = ""] = route.split(" ");
			const before = snapshot();
			const res = await owner.request(path, {
				method,
				headers: {
					"content-type": "application/json",
					"sec-fetch-site": "same-site",
				},
				body: "{}",
			});
			expect(await codeOf(res)).toBe("cross_site");
			expect(snapshot()).toEqual(before);
		},
	);
});

describe("回数制限", () => {
	const NEW = "new@example.com";
	test.each([
		[
			"RL_IP",
			"POST /api/signup",
			{ email: NEW, password: PASSWORD, termsAccepted: true },
		],
		[
			"RL_ACCOUNT",
			"POST /api/signup",
			{ email: NEW, password: PASSWORD, termsAccepted: true },
		],
		["RL_IP", "POST /api/signin", { email: EMAIL, password: PASSWORD }],
		["RL_ACCOUNT", "POST /api/signin", { email: EMAIL, password: PASSWORD }],
		["RL_IP", "POST /api/reset/request", { email: EMAIL }],
		["RL_IP", "POST /api/reset/confirm", { token: "t", password: PASSWORD }],
		["RL_IP", "POST /api/verify/resend", { email: EMAIL }],
		["RL_IP", "POST /api/verify/confirm", { token: "t", password: PASSWORD }],
		[
			"RL_ACCOUNT",
			"POST /api/account/password",
			{ currentPassword: PASSWORD, newPassword: "brand new pass 2" },
		],
		["RL_MAIL", "POST /api/account/email", { newEmail: NEW }],
		["RL_IP", "PUT /api/account/avatar", {}],
		["RL_ACCOUNT", "POST /api/passkeys/register/options", {}],
		["RL_IP", "POST /api/passkeys/signin/options", {}],
		["RL_IP", "POST /api/passkeys/signin/verify", { response: { id: "x" } }],
		["RL_IP", "POST /api/oauth/consent", { query: "" }],
		["RL_IP", "GET /oauth/authorize?client_id=x", {}],
	])("%s を使い切ると、%s は何もせずに断る", async (limiter, route, body) => {
		const before = snapshot();
		const sent = app.mails.length;
		app.exhausted.add(limiter);
		const res = await call(owner, route, body);
		expect(res.status).toBe(429);
		expect(await codeOf(res)).toBe("rate_limited");
		expect(snapshot()).toEqual(before);
		expect(app.mails).toHaveLength(sent);
	});

	test.each([
		["/api/reset/request", { email: EMAIL }],
		["/api/signup", { email: EMAIL, password: PASSWORD, termsAccepted: true }],
		["/api/signup", { email: NEW, password: PASSWORD, termsAccepted: true }],
	])(
		"同じ宛先へのメールが多すぎるときは、%s の応答を変えずに送らない",
		async (path, body) => {
			const sent = app.mails.length;
			app.exhausted.add("RL_MAIL");
			expect((await new Browser(app).send(path, body)).status).toBe(200);
			expect(app.mails).toHaveLength(sent);
		},
	);

	test("仕組みが落ちている間も、サインインは止めない", async () => {
		const down = {
			limit: async () => {
				throw new Error("down");
			},
		};
		Object.assign(app.env, { RL_IP: down, RL_ACCOUNT: down });
		expect((await owner.signin(EMAIL, PASSWORD)).status).toBe(200);
	});
});

describe("形の合わない依頼", () => {
	const WITH_BODY = [
		"POST /api/signup",
		"POST /api/signin",
		"POST /api/reset/request",
		"POST /api/reset/confirm",
		"POST /api/verify/confirm",
		"POST /api/verify/resend",
		"PATCH /api/account",
		"DELETE /api/account",
		"POST /api/account/password",
		"POST /api/account/email",
		"POST /api/passkeys/register/verify",
		"POST /api/passkeys/signin/verify",
		"POST /api/oauth/consent",
		"POST /api/oauth/consent/decide",
	];
	test.each(WITH_BODY)("%s は落ちずに断る", async (route) => {
		const before = snapshot();
		for (const body of [null, [], "x", 1, {}]) {
			const res = await call(owner, route, body);
			// 表示名は、ないときに消す
			if (route === "PATCH /api/account" && res.status === 200) continue;
			expect(res.status).toBeWithin(400, 410);
		}
		if (route !== "PATCH /api/account") expect(snapshot()).toEqual(before);
	});

	test("大きすぎる依頼は、中身が正しくても読まない", async () => {
		const body = {
			email: EMAIL,
			password: PASSWORD,
			padding: "あ".repeat(17_000),
		};
		expect(await codeOf(await owner.send("/api/signin", body))).toBe(
			"bad_json",
		);
	});

	test.each([
		[{ email: "not-an-email" }, "invalid_email"],
		[{ email: `${"a".repeat(250)}@example.com` }, "invalid_email"],
		[{ password: "short1" }, "invalid_password"],
		[{ termsAccepted: false }, "terms_required"],
		[{ termsAccepted: "yes" }, "terms_required"],
	])("サインアップは %j を断る", async (bad, code) => {
		const good = {
			email: "new@example.com",
			password: PASSWORD,
			termsAccepted: true,
		};
		const res = await owner.send("/api/signup", { ...good, ...bad });
		expect(res.status).toBe(400);
		expect(await codeOf(res)).toBe(code);
		expect(app.db.query("SELECT * FROM users").all()).toHaveLength(1);
	});
});
