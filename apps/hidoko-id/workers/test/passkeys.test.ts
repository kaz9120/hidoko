import { afterEach, beforeEach, describe, expect, spyOn, test } from "bun:test";
import { getCopy } from "../../app/copy";
import { Authenticator } from "./authenticator";
import { APP_ORIGIN, Browser, codeOf, ORIGIN, TestApp } from "./harness";

const EMAIL = "owner@example.com";
const PASSWORD = "correct horse 1";
const HOUR = 60 * 60 * 1000;

let app: TestApp;
let owner: Browser;
let device: Authenticator;
let logs: ReturnType<typeof spyOn>[];

beforeEach(async () => {
	app = new TestApp();
	logs = [spyOn(console, "log"), spyOn(console, "error")].map((s) =>
		s.mockImplementation(() => {}),
	);
	owner = await createUser(EMAIL);
	device = await Authenticator.create();
});
afterEach(() => {
	for (const s of logs) s.mockRestore();
});

async function createUser(email: string): Promise<Browser> {
	const browser = new Browser(app);
	await browser.signup(email, PASSWORD);
	await browser.get(app.lastLink());
	await browser.signin(email, PASSWORD);
	return browser;
}

// biome-ignore lint/suspicious/noExplicitAny: 応答の中身はテストごとに確かめる
async function optionsOf(res: Response): Promise<any> {
	expect(res.status).toBe(200);
	return ((await res.json()) as { options: unknown }).options;
}

async function register(
	browser: Browser,
	authenticator: Authenticator,
	overrides = {},
): Promise<Response> {
	const options = await optionsOf(
		await browser.send("/api/passkeys/register/options", {}),
	);
	return browser.send("/api/passkeys/register/verify", {
		response: await authenticator.register(options, overrides),
	});
}

async function signin(
	browser: Browser,
	authenticator: Authenticator,
	overrides = {},
	returnTo?: string,
): Promise<Response> {
	const options = await optionsOf(
		await browser.send("/api/passkeys/signin/options", {}),
	);
	return browser.send("/api/passkeys/signin/verify", {
		response: await authenticator.sign(options, overrides),
		returnTo,
	});
}

async function passkeys(browser: Browser) {
	const res = await browser.get("/api/passkeys");
	return ((await res.json()) as { passkeys: { id: string }[] }).passkeys;
}

describe("パスキーの登録", () => {
	test("登録すると一覧に出て、本人にメールで知らせる", async () => {
		expect((await register(owner, device)).status).toBe(200);
		expect((await passkeys(owner)).map((p) => p.id)).toEqual([device.id]);
		expect(app.mails.at(-1)).toMatchObject({
			to: EMAIL,
			subject: getCopy("en").mail.passkeyAdded.subject,
		});
	});

	test("サインインしていない人と、サインインから時間が経った人は登録できない", async () => {
		const path = "/api/passkeys/register/options";
		expect((await new Browser(app).send(path, {})).status).toBe(401);
		app.ageSessions(HOUR);
		expect(await codeOf(await owner.send(path, {}))).toBe("reauth_required");
	});

	test("他のサイトでの登録と、本人確認のない登録は断る", async () => {
		const origin = "https://evil.example.test";
		expect(await codeOf(await register(owner, device, { origin }))).toBe(
			"invalid_passkey",
		);
		expect(
			await codeOf(await register(owner, device, { userVerified: false })),
		).toBe("invalid_passkey");
		expect(await passkeys(owner)).toEqual([]);
	});

	test("他人が登録済みのパスキーは、自分のものにできない", async () => {
		await register(owner, device);
		const other = await createUser("other@example.com");
		expect(await codeOf(await register(other, device))).toBe(
			"already_registered",
		);
	});

	test("サインイン用の問いかけでは登録できない", async () => {
		const options = await optionsOf(
			await owner.send("/api/passkeys/signin/options", {}),
		);
		const response = await device.register({ ...options, user: { id: "x" } });
		expect(
			await codeOf(
				await owner.send("/api/passkeys/register/verify", { response }),
			),
		).toBe("challenge_expired");
	});

	test("10 個まで登録できる", async () => {
		for (let i = 0; i < 10; i++) {
			await register(owner, await Authenticator.create());
		}
		expect(
			await codeOf(await owner.send("/api/passkeys/register/options", {})),
		).toBe("too_many_passkeys");
	});
});

describe("パスキーでのサインイン", () => {
	let browser: Browser;
	beforeEach(async () => {
		await register(owner, device);
		browser = new Browser(app);
	});

	test("メールもパスワードも使わずにサインインし、アプリへ戻る", async () => {
		const returnTo = `${APP_ORIGIN}/x`;
		const res = await signin(browser, device, {}, returnTo);
		expect(await res.json()).toEqual({
			ok: true,
			redirectTo: returnTo,
		});
		const me = (await (await browser.get("/api/me")).json()) as {
			user: { email: string };
		};
		expect(me.user.email).toBe(EMAIL);
	});

	test("サインインし直したことになり、重要な操作ができる", async () => {
		app.ageSessions(HOUR);
		await signin(owner, device);
		const res = await owner.send("/api/passkeys/register/options", {});
		expect(res.status).toBe(200);
	});

	test.each([
		["他のサイトで作った署名", { origin: "https://evil.example.test" }],
		["本人確認をしていない署名", { userVerified: false }],
		["別の利用者を名乗る応答", { userHandle: "c29tZW9uZQ" }],
	])("%sは断る", async (_name, overrides) => {
		expect(await codeOf(await signin(browser, device, overrides))).toBe(
			"invalid_passkey",
		);
		expect((await browser.get("/api/me")).status).toBe(401);
	});

	test("同じ応答は 2 度使えない", async () => {
		const options = await optionsOf(
			await browser.send("/api/passkeys/signin/options", {}),
		);
		const cookies = new Map(browser.cookies);
		const body = { response: await device.sign(options) };
		const path = "/api/passkeys/signin/verify";
		expect((await browser.send(path, body)).status).toBe(200);
		const replay = new Browser(app);
		replay.cookies = cookies;
		expect(await codeOf(await replay.send(path, body))).toBe(
			"challenge_expired",
		);
	});

	test("別のブラウザで進めた手続きの続きはできない", async () => {
		const options = await optionsOf(
			await browser.send("/api/passkeys/signin/options", {}),
		);
		const response = await device.sign(options);
		const victim = new Browser(app);
		await victim.send("/api/passkeys/signin/options", {});
		expect(
			await codeOf(
				await victim.send("/api/passkeys/signin/verify", { response }),
			),
		).toBe("invalid_passkey");
	});

	test("問いかけは、時間が経つと使えない", async () => {
		await register(owner, device);
		const visitor = new Browser(app);
		const options = await optionsOf(
			await visitor.send("/api/passkeys/signin/options", {}),
		);
		app.db.exec("UPDATE webauthn_challenges SET expires_at = 1");
		const res = await visitor.send("/api/passkeys/signin/verify", {
			response: await device.sign(options),
		});
		expect(await codeOf(res)).toBe("challenge_expired");
	});

	test("使用回数が戻ったパスキーは、複製とみなして断る", async () => {
		app.db.exec("UPDATE passkeys SET counter = 1000");
		expect(await codeOf(await signin(browser, device))).toBe("invalid_passkey");
	});

	test("形の崩れた応答でも落ちない", async () => {
		for (const response of [null, {}, { id: device.id }]) {
			await browser.send("/api/passkeys/signin/options", {});
			const res = await browser.send("/api/passkeys/signin/verify", {
				response,
			});
			expect([400, 401]).toContain(res.status);
		}
	});
});

describe("パスキーの削除", () => {
	beforeEach(async () => {
		await register(owner, device);
	});

	test("削除すると使えなくなり、本人にメールで知らせる", async () => {
		await owner.send(`/api/passkeys/${device.id}`, {}, "DELETE");
		expect(app.mails.at(-1)?.subject).toBe(
			getCopy("en").mail.passkeyRemoved.subject,
		);
		expect(await codeOf(await signin(new Browser(app), device))).toBe(
			"unknown_passkey",
		);
	});

	test("他人のパスキーは削除できない", async () => {
		const other = await createUser("other@example.com");
		const res = await other.send(`/api/passkeys/${device.id}`, {}, "DELETE");
		expect(res.status).toBe(404);
		expect(await passkeys(owner)).toHaveLength(1);
	});

	test("パスワードを再設定すると、登録済みのパスキーは使えなくなる", async () => {
		await owner.send("/api/reset/request", { email: EMAIL });
		const token = new URL(app.lastLink()).searchParams.get("token");
		await owner.send("/api/reset/confirm", {
			token,
			password: "brand new pass 2",
		});
		expect((await signin(new Browser(app), device)).status).toBe(401);
	});

	test("期限切れの問いかけを定期的に消す", async () => {
		await owner.send("/api/passkeys/signin/options", {});
		app.db.exec("UPDATE webauthn_challenges SET expires_at = 1");
		await app.runCron();
		expect(app.db.query("SELECT * FROM webauthn_challenges").all()).toEqual([]);
	});
});

describe("Turnstile", () => {
	let calls: URLSearchParams[];
	let reply: () => Response;
	let fetchSpy: ReturnType<typeof spyOn>;

	beforeEach(() => {
		calls = [];
		reply = () => Response.json({ success: true });
		fetchSpy = spyOn(globalThis, "fetch").mockImplementation((async (
			_url: string,
			init: RequestInit,
		) => {
			calls.push(init.body as URLSearchParams);
			return reply();
		}) as unknown as typeof fetch);
	});
	afterEach(() => {
		fetchSpy.mockRestore();
	});

	function enable() {
		Object.assign(app.env, {
			TURNSTILE_SITE_KEY: "site",
			TURNSTILE_SECRET_KEY: "secret",
		});
	}
	const attempt = (turnstileToken?: string) =>
		new Browser(app).send("/api/signin", {
			email: EMAIL,
			password: PASSWORD,
			turnstileToken,
		});

	test("鍵を設定するまでは働かない", async () => {
		expect((await attempt()).status).toBe(200);
		expect(calls).toEqual([]);
		const page = await owner.get("/signin");
		expect(page.headers.get("content-security-policy")).not.toContain(
			"challenges.cloudflare.com",
		);
	});

	test("トークンがないか、確かめて無効なら断る", async () => {
		enable();
		expect(await codeOf(await attempt())).toBe("bot_check_failed");
		reply = () => Response.json({ success: false }, { status: 400 });
		expect(await codeOf(await attempt("bad"))).toBe("bot_check_failed");
	});

	test("有効なトークンなら通し、画面でも部品を読み込めるようにする", async () => {
		enable();
		expect((await attempt("good")).status).toBe(200);
		expect(calls[0]?.get("response")).toBe("good");
		const page = await owner.get("/signin");
		expect(page.headers.get("content-security-policy")).toContain(
			"frame-src 'self' https://challenges.cloudflare.com",
		);
	});

	test("メールを送る操作でも確かめる", async () => {
		enable();
		const sent = app.mails.length;
		for (const path of [
			"/api/signup",
			"/api/reset/request",
			"/api/verify/resend",
		]) {
			const res = await owner.send(path, {
				email: EMAIL,
				password: PASSWORD,
				termsAccepted: true,
			});
			expect(await codeOf(res)).toBe("bot_check_failed");
		}
		expect(app.mails.length).toBe(sent);
	});

	test("Turnstile が落ちている間は、サインインを止めない", async () => {
		enable();
		reply = () => new Response("", { status: 503 });
		expect((await attempt("any")).status).toBe(200);
	});
});

test("パスキーはこのサイトのドメインにだけ結び付ける", async () => {
	const options = await optionsOf(
		await owner.send("/api/passkeys/register/options", {}),
	);
	expect(options.rp.id).toBe(new URL(ORIGIN).hostname);
});
