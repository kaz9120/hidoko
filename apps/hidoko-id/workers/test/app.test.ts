import { afterEach, beforeEach, describe, expect, spyOn, test } from "bun:test";
import { getCopy } from "../../app/copy";
import { clientKey } from "../rate-limit";
import { APP_ORIGIN, Browser, codeOf, ORIGIN, TestApp } from "./harness";

const EMAIL = "owner@example.com";
const PASSWORD = "correct horse 1";
const ATTACKER_PASSWORD = "attacker pass 1";
const SESSION = "__Host-hidoko_session";
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);
const HOUR = 60 * 60 * 1000;

let app: TestApp;
let owner: Browser;
let attacker: Browser;
let logs: ReturnType<typeof spyOn>[];

beforeEach(() => {
	app = new TestApp();
	owner = new Browser(app);
	attacker = new Browser(app);
	logs = [spyOn(console, "log"), spyOn(console, "error")].map((s) =>
		s.mockImplementation(() => {}),
	);
});
afterEach(() => {
	for (const s of logs) s.mockRestore();
});

async function createOwner(): Promise<void> {
	await owner.signup(EMAIL, PASSWORD);
	await owner.get(app.lastLink());
	expect((await owner.signin(EMAIL, PASSWORD)).status).toBe(200);
}

describe("サインアップとメール確認", () => {
	test("同じブラウザでリンクを開くと、そのパスワードでサインインできる", async () => {
		await owner.signup(EMAIL, PASSWORD);
		const res = await owner.get(app.lastLink());
		expect(res.headers.get("location")).toContain("/signin?");
		await owner.signin(EMAIL, PASSWORD);
		expect((await owner.get("/api/me")).status).toBe(200);
	});

	test("確認が済むまでセッションは発行しない", async () => {
		await owner.signup(EMAIL, PASSWORD);
		await owner.signin(EMAIL, PASSWORD);
		expect(owner.cookies.has(SESSION)).toBe(false);
	});

	test("他人が先に登録していても、本人がリンクを開くだけでは他人のパスワードは有効にならない", async () => {
		await attacker.signup(EMAIL, ATTACKER_PASSWORD);
		const res = await owner.get(app.lastLink());
		const location = new URL(res.headers.get("location") ?? "");
		expect(location.pathname).toBe("/verify-email/password");
		expect(app.user(EMAIL)?.email_verified).toBe(0);

		const token = location.searchParams.get("token");
		await owner.send("/api/verify/confirm", { token, password: PASSWORD });
		expect((await attacker.signin(EMAIL, ATTACKER_PASSWORD)).status).toBe(401);
		expect((await owner.signin(EMAIL, PASSWORD)).status).toBe(200);
	});

	test("本人の登録後に他人が上書きし、本人が再送しても、他人のパスワードは有効にならない", async () => {
		await owner.signup(EMAIL, PASSWORD);
		const firstLink = app.lastLink();
		await attacker.signup(EMAIL, ATTACKER_PASSWORD);
		expect((await owner.get(firstLink)).headers.get("location")).toContain(
			"expired=1",
		);
		await owner.send("/api/verify/resend", { email: EMAIL });
		await owner.get(app.lastLink());
		expect(app.user(EMAIL)?.email_verified).toBe(0);
	});

	test("メールは、画面が伝えた言語で送る", async () => {
		for (const [header, locale] of [
			["ja", "ja"],
			["en", "en"],
			["fr", "en"],
		] as const) {
			await owner.request("/api/signup", {
				method: "POST",
				headers: {
					"content-type": "application/json",
					"sec-fetch-site": "same-origin",
					"accept-language": header,
				},
				body: JSON.stringify({
					email: `${header}@example.com`,
					password: PASSWORD,
					termsAccepted: true,
				}),
			});
			expect(app.mails.at(-1)?.subject).toBe(
				getCopy(locale).mail.verify.subject,
			);
		}
	});

	test("登録済みのメールでも応答は変えず、本人にだけ知らせる", async () => {
		await createOwner();
		const before = app.user(EMAIL);
		const known = await attacker.signup(EMAIL, ATTACKER_PASSWORD);
		expect(app.mails.at(-1)?.subject).toBe(
			getCopy("en").mail.accountExists.subject,
		);
		const unknown = await attacker.signup("new@example.com", PASSWORD);
		expect(known.status).toBe(unknown.status);
		expect(Object.keys(await known.json())).toEqual(
			Object.keys(await unknown.json()),
		);
		expect(app.user(EMAIL)?.password_hash).toBe(before?.password_hash ?? "");
	});

	test("確認リンクは 1 回しか使えない", async () => {
		await owner.signup(EMAIL, PASSWORD);
		const link = app.lastLink();
		await owner.get(link);
		expect((await owner.get(link)).headers.get("location")).toContain(
			"expired=1",
		);
	});
});

describe("セッション", () => {
	beforeEach(createOwner);

	test("cookie は他のサブドメインに渡らない属性で発行する", async () => {
		const res = await owner.signin(EMAIL, PASSWORD);
		const cookie = res.headers.get("set-cookie") ?? "";
		expect(cookie).toStartWith(`${SESSION}=`);
		for (const attr of ["HttpOnly", "Secure", "Path=/", "SameSite=Lax"]) {
			expect(cookie).toContain(attr);
		}
		expect(cookie).not.toContain("Domain");
	});

	test("cookie の値をそのまま DB に残さない", () => {
		const row = app.db.query("SELECT id FROM sessions").get() as { id: string };
		expect(row.id).not.toBe(owner.cookies.get(SESSION));
	});

	test("サインインし直すと前のセッションは無効になる", async () => {
		const old = owner.cookies.get(SESSION) ?? "";
		await owner.signin(EMAIL, PASSWORD);
		attacker.cookies.set(SESSION, old);
		expect((await attacker.get("/api/me")).status).toBe(401);
	});

	test("サインアウトするとサーバー側でも無効になる", async () => {
		const old = owner.cookies.get(SESSION) ?? "";
		await owner.send("/api/signout", {});
		attacker.cookies.set(SESSION, old);
		expect((await attacker.get("/api/me")).status).toBe(401);
	});

	test("他人のセッションは失効させられない", async () => {
		await attacker.signup("other@example.com", ATTACKER_PASSWORD);
		await attacker.get(app.lastLink());
		await attacker.signin("other@example.com", ATTACKER_PASSWORD);
		const { sessions } = (await (await owner.get("/api/sessions")).json()) as {
			sessions: { id: string }[];
		};
		const res = await attacker.send(
			`/api/sessions/${sessions[0]?.id}/revoke`,
			{},
		);
		expect(res.status).toBe(404);
		expect((await owner.get("/api/me")).status).toBe(200);
	});

	test("期限切れのセッションとトークンを定期的に消す", async () => {
		app.db.exec("UPDATE sessions SET expires_at = 1");
		app.db.exec("UPDATE email_verification_tokens SET expires_at = 1");
		await app.runCron();
		for (const table of ["sessions", "email_verification_tokens"]) {
			expect(app.db.query(`SELECT * FROM ${table}`).all()).toEqual([]);
		}
	});
});

describe("パスワードの再設定", () => {
	beforeEach(createOwner);

	test("再設定すると、既存のセッションはすべて無効になる", async () => {
		await attacker.send("/api/reset/request", { email: EMAIL });
		const token = new URL(app.lastLink()).searchParams.get("token");
		const password = "brand new pass 2";
		const body = { token, password };
		expect((await attacker.send("/api/reset/confirm", body)).status).toBe(200);
		expect((await owner.get("/api/me")).status).toBe(401);
		expect((await owner.signin(EMAIL, password)).status).toBe(200);
		expect((await attacker.send("/api/reset/confirm", body)).status).toBe(410);
	});

	test("アカウントがなくても応答は同じで、メールは送らない", async () => {
		const sent = app.mails.length;
		const email = "nobody@example.com";
		const res = await attacker.send("/api/reset/request", { email });
		expect(JSON.parse(await res.text())).toEqual({ ok: true, email });
		expect(app.mails.length).toBe(sent);
	});

	test("リンクは 1 時間で失効する", async () => {
		await owner.send("/api/reset/request", { email: EMAIL });
		const row = app.db
			.query("SELECT expires_at - created_at AS ttl FROM password_reset_tokens")
			.get() as { ttl: number };
		expect(row.ttl).toBe(HOUR);
	});
});

describe("重要な操作の前の再認証", () => {
	beforeEach(createOwner);

	test("サインインから時間が経つと、メール変更と削除はサインインし直すまでできない", async () => {
		app.ageSessions(HOUR);
		const change = { newEmail: "new@example.com" };
		const remove = { confirmEmail: EMAIL };
		expect(await codeOf(await owner.send("/api/account/email", change))).toBe(
			"reauth_required",
		);
		expect(
			await codeOf(await owner.send("/api/account", remove, "DELETE")),
		).toBe("reauth_required");

		await owner.signin(EMAIL, PASSWORD);
		expect((await owner.send("/api/account/email", change)).status).toBe(200);
		expect((await owner.send("/api/account", remove, "DELETE")).status).toBe(
			200,
		);
		expect(app.user(EMAIL)).toBeNull();
	});

	test("メールを変えると、旧メールに届いた再設定リンクは使えなくなる", async () => {
		await owner.send("/api/reset/request", { email: EMAIL });
		const token = new URL(app.lastLink()).searchParams.get("token");
		await owner.send("/api/account/email", { newEmail: "new@example.com" });
		const link = app.mails.at(-2)?.text.match(/https:\S+/)?.[0] ?? "";
		await owner.get(link);
		expect(app.user("new@example.com")).not.toBeNull();
		const res = await attacker.send("/api/reset/confirm", {
			token,
			password: ATTACKER_PASSWORD,
		});
		expect(res.status).toBe(410);
	});
});

describe("Google でのサインイン", () => {
	let fetchSpy: ReturnType<typeof spyOn>;
	let tokenRequest: URLSearchParams;
	let claims: Record<string, unknown>;
	let pictures: string[];

	beforeEach(() => {
		pictures = [];
		claims = {
			iss: "https://accounts.google.com",
			aud: "client-id",
			sub: "google-1",
			email: EMAIL,
			email_verified: true,
			hd: "example.com",
			exp: Math.floor(Date.now() / 1000) + 600,
		};
		fetchSpy = spyOn(globalThis, "fetch").mockImplementation((async (
			url: string,
			init: RequestInit,
		) => {
			if (url.includes("googleusercontent.com")) {
				pictures.push(url);
				return new Response(JPEG);
			}
			tokenRequest = init.body as URLSearchParams;
			const payload = Buffer.from(JSON.stringify(claims)).toString("base64url");
			return Response.json({ id_token: `h.${payload}.s` });
		}) as unknown as typeof fetch);
	});
	afterEach(() => fetchSpy.mockRestore());

	async function start(browser: Browser, returnTo = ""): Promise<string> {
		const res = await browser.get(
			`/oauth/start/google?return_to=${encodeURIComponent(returnTo)}`,
		);
		const params = new URL(res.headers.get("location") ?? "").searchParams;
		claims.nonce ??= params.get("nonce");
		expect(params.get("code_challenge_method")).toBe("S256");
		return `/oauth/callback/google?code=c&state=${params.get("state")}`;
	}

	async function errorOf(res: Response): Promise<string | null> {
		const url = new URL(res.headers.get("location") ?? "", ORIGIN);
		return url.searchParams.get("oauth_error");
	}

	test("サインインでき、PKCE の検証値を送る", async () => {
		const res = await owner.get(await start(owner, "/account/sessions"));
		expect(res.headers.get("location")).toBe("/account/sessions");
		expect(tokenRequest.get("code_verifier")).toHaveLength(43);
		expect((await owner.get("/api/me")).status).toBe(200);
	});

	test("使えるログイン方法を、設定の画面に返す", async () => {
		const login = async () =>
			((await (await owner.get("/api/me")).json()) as { login: unknown }).login;
		await owner.get(await start(owner));
		expect(await login()).toEqual({
			hasPassword: false,
			google: { email: EMAIL },
		});
		await owner.send("/api/account/password", { newPassword: PASSWORD });
		expect(await login()).toEqual({
			hasPassword: true,
			google: { email: EMAIL },
		});
	});

	test("Google の画像を取り込み、本人が消したあとは取り込まない", async () => {
		const avatarUrl = async () =>
			(
				(await (await owner.get("/api/me")).json()) as {
					user: { avatarUrl: string | null };
				}
			).user.avatarUrl;
		claims.picture = "https://lh3.googleusercontent.com/a/x=s96-c";
		await owner.get(await start(owner));
		expect(pictures).toEqual(["https://lh3.googleusercontent.com/a/x=s256-c"]);
		expect((await owner.get((await avatarUrl()) ?? "")).status).toBe(200);

		await owner.send("/api/account/avatar", {}, "DELETE");
		delete claims.nonce;
		await owner.get(await start(owner));
		expect(await avatarUrl()).toBeNull();
		expect(pictures).toHaveLength(1);
	});

	test("Google 以外の配信元の画像は取りに行かない", async () => {
		claims.picture = "https://googleusercontent.com.evil.example/a";
		await owner.get(await start(owner));
		expect(pictures).toEqual([]);
		expect((await owner.get("/api/me")).status).toBe(200);
	});

	test("始めたのと別のブラウザに戻ってきたら断る", async () => {
		const callback = await start(attacker);
		expect(await errorOf(await owner.get(callback))).toBe("state_expired");
		expect(owner.cookies.has(SESSION)).toBe(false);
	});

	test("未確認のアカウントに紐付けるときは、設定済みのパスワードを捨てる", async () => {
		await attacker.signup(EMAIL, ATTACKER_PASSWORD);
		await owner.get(await start(owner));
		expect((await owner.get("/api/me")).status).toBe(200);
		expect((await attacker.signin(EMAIL, ATTACKER_PASSWORD)).status).toBe(401);
	});

	test("確認済みのアカウントには、Google が持ち主を保証できるメールだけ紐付ける", async () => {
		await createOwner();
		delete claims.hd;
		expect(await errorOf(await attacker.get(await start(attacker)))).toBe(
			"link_requires_password",
		);
		delete claims.nonce;
		claims.hd = "example.com";
		await attacker.get(await start(attacker));
		expect((await attacker.get("/api/me")).status).toBe(200);
	});

	test("つないだあとは、Google のメールが変わっても同じアカウントに入る", async () => {
		await owner.get(await start(owner));
		const { id } = app.user(EMAIL) ?? {};
		delete claims.nonce;
		claims.email = "renamed@example.com";
		await attacker.get(await start(attacker));
		const me = (await (await attacker.get("/api/me")).json()) as {
			user: { id: string };
			login: { google: { email: string } };
		};
		expect(me.user.id).toBe(id ?? "");
		expect(me.login.google.email).toBe("renamed@example.com");
		expect(app.db.query("SELECT * FROM users").all()).toHaveLength(1);
	});

	test("10 分を過ぎた手続きと、2 度目の戻りは断る", async () => {
		const late = await start(owner);
		app.db.exec("UPDATE oauth_state SET expires_at = 1");
		expect(await errorOf(await owner.get(late))).toBe("state_expired");

		const callback = await start(owner);
		const cookies = new Map(owner.cookies);
		await owner.get(callback);
		owner.cookies = cookies;
		expect(await errorOf(await owner.get(callback))).toBe("state_expired");
	});

	test("途中でやめたときと、Google が失敗したときは、ログインの画面に戻す", async () => {
		const cancelled = await owner.get(
			"/oauth/callback/google?error=access_denied&state=x",
		);
		expect(await errorOf(cancelled)).toBe("oauth_access_denied");
		expect(await errorOf(await owner.get("/oauth/callback/google"))).toBe(
			"missing_params",
		);

		for (const [respond, error] of [
			[() => new Response("no", { status: 500 }), "token_exchange_failed"],
			[() => Promise.reject(new Error("timeout")), "token_exchange_failed"],
			[() => Response.json({}), "missing_id_token"],
			[() => Response.json({ id_token: "broken" }), "invalid_id_token"],
			[() => Response.json({ id_token: "a.e30.c" }), "invalid_id_token"],
		] as const) {
			const callback = await start(owner);
			fetchSpy.mockImplementationOnce((async () => respond()) as never);
			expect(await errorOf(await owner.get(callback))).toBe(error);
			expect(owner.cookies.has(SESSION)).toBe(false);
		}
	});

	test("鍵がそろっていなければ、Google へ送らない", async () => {
		app.env.GOOGLE_CLIENT_SECRET = "";
		const res = await owner.get("/oauth/start/google");
		expect(await errorOf(res)).toBe("oidc_not_configured");
	});

	test.each([
		["iss", "https://evil.example", "invalid_issuer"],
		["aud", "other-client", "invalid_audience"],
		["exp", 1, "id_token_expired"],
		["nonce", "other", "nonce_mismatch"],
		["email_verified", false, "email_not_verified"],
	])("%s が正しくない id_token は断る", async (key, value, error) => {
		claims[key] = value;
		expect(await errorOf(await owner.get(await start(owner)))).toBe(error);
		expect(owner.cookies.has(SESSION)).toBe(false);
	});
});

describe("アバター画像", () => {
	beforeEach(createOwner);

	const put = (body: Uint8Array | string) =>
		owner.request("/api/account/avatar", {
			method: "PUT",
			headers: { "sec-fetch-site": "same-origin" },
			body: body as string,
		});
	const urlOf = async (res: Response) =>
		((await res.json()) as { avatarUrl: string }).avatarUrl;

	test("保存した画像を配り、差し替えや退会で前の画像は消える", async () => {
		const first = await urlOf(await put(JPEG));
		const image = await attacker.get(first);
		expect(image.headers.get("content-type")).toBe("image/jpeg");
		expect(image.headers.get("cross-origin-resource-policy")).toBe(
			"cross-origin",
		);
		expect(new Uint8Array(await image.arrayBuffer())).toEqual(JPEG);

		const second = await urlOf(await put(JPEG));
		expect((await attacker.get(first)).status).toBe(404);
		expect((await attacker.get(second)).status).toBe(200);
		await owner.send("/api/account", { confirmEmail: EMAIL }, "DELETE");
		expect((await attacker.get(second)).status).toBe(404);
	});

	test("PNG と WebP も受け取り、似せただけのものは断る", async () => {
		const bytes = (text: string) =>
			Uint8Array.from(text, (c) => c.charCodeAt(0));
		for (const [body, type] of [
			["\x89PNG\r\n\x1a\n....", "image/png"],
			["RIFF....WEBP", "image/webp"],
		] as const) {
			const image = await owner.get(await urlOf(await put(bytes(body))));
			expect(image.headers.get("content-type")).toBe(type);
		}
		for (const body of ["RIFF....WAVE", "....____WEBP", "\x89PNG"]) {
			expect(await codeOf(await put(bytes(body)))).toBe("invalid_avatar");
		}
	});

	test("画像でないもの、大きすぎるもの、ログインしていない人からは受け取らない", async () => {
		expect(await codeOf(await put("<svg onload=alert(1)>"))).toBe(
			"invalid_avatar",
		);
		const large = new Uint8Array(201 * 1024);
		large.set(JPEG);
		expect(await codeOf(await put(large))).toBe("invalid_avatar");
		owner.cookies.clear();
		expect((await put(JPEG)).status).toBe(401);
	});
});

describe("リクエストの検査", () => {
	beforeEach(createOwner);

	test.each([
		["別のサブドメインから", { "sec-fetch-site": "same-site" }],
		["別のサイトから", { origin: "https://evil.example" }],
		["送信元が分からない", {}],
	])("%s の変更操作は断る", async (_name, headers) => {
		const res = await owner.request("/api/signout", {
			method: "POST",
			headers,
		});
		expect(res.status).toBe(403);
		expect((await owner.get("/api/me")).status).toBe(200);
	});

	test("JSON を装った Content-Type は受け付けない", async () => {
		const res = await owner.request("/api/signin", {
			method: "POST",
			headers: {
				"sec-fetch-site": "same-origin",
				"content-type": "text/plain; application/json",
			},
			body: JSON.stringify({ email: EMAIL, password: PASSWORD }),
		});
		expect(await codeOf(res)).toBe("bad_json");
	});

	test("文字列でない値を送っても落ちない", async () => {
		const res = await owner.send("/api/signin", {
			email: { a: 1 },
			password: 1,
		});
		expect(res.status).toBe(400);
	});

	test("回数制限を超えると 429 を返し、パスワードは確かめない", async () => {
		app.exhausted.add("RL_ACCOUNT");
		const res = await attacker.signin(EMAIL, PASSWORD);
		expect(res.status).toBe(429);
		expect(res.headers.get("retry-after")).toBe("60");
	});

	test("存在しない API は画面ではなく 404 を返す", async () => {
		expect((await owner.get("/api/nope")).status).toBe(404);
		expect((await owner.get("/api/constructor")).status).toBe(404);
		expect((await owner.get("/api/signin")).status).toBe(405);
	});
});

describe("サインイン後の戻り先", () => {
	beforeEach(createOwner);

	test.each([
		["/account/credentials", "/account/credentials"],
		[`${APP_ORIGIN}/x`, `${APP_ORIGIN}/x`],
		["https://evil.example/", "/"],
		[`${APP_ORIGIN}.evil.example/`, "/"],
		["//evil.example/", "/"],
		["/\\evil.example/", "/"],
		["/.//evil.example/", "/"],
		["javascript:alert(1)", "/"],
	])("%s は %s へ送る", async (returnTo, expected) => {
		const res = await owner.signin(EMAIL, PASSWORD, returnTo);
		expect(((await res.json()) as { redirectTo: string }).redirectTo).toBe(
			expected,
		);
	});
});

test("サインインの応答には、アカウントの画面へ進むときだけ /api/me の中身を添える", async () => {
	await createOwner();
	const { ok: _, ...me } = (await (await owner.get("/api/me")).json()) as {
		ok: boolean;
	};
	const bodyOf = async (returnTo?: string) =>
		(await owner.signin(EMAIL, PASSWORD, returnTo)).json();
	expect(await bodyOf()).toEqual({ ok: true, redirectTo: "/", me });
	expect(await bodyOf(APP_ORIGIN)).toEqual({
		ok: true,
		redirectTo: APP_ORIGIN,
	});
});

describe("画面の出し方", () => {
	const locationOf = async (browser: Browser, path: string) =>
		(await browser.get(path)).headers.get("location");

	test("別の画面へ移るだけの URL は、画面を読み込ませずに送る", async () => {
		expect(await locationOf(owner, "/")).toBe(`${ORIGIN}/signin`);
		expect(await locationOf(owner, "/account/apps?a=1")).toBe(
			`${ORIGIN}/signin?return_to=%2Faccount%2Fapps%3Fa%3D1`,
		);
		await createOwner();
		expect(await locationOf(owner, "/")).toBe(`${ORIGIN}/account`);
		expect((await owner.get("/account/apps")).status).toBe(200);
	});

	/** アカウントの画面の HTML に入れた、/api/me の答え。 */
	const initialMe = async (browser: Browser, path: string) => {
		app.env.ASSETS = {
			fetch: async () =>
				new Response("<html><body><p>枠</p></body></html>", {
					headers: { "Content-Type": "text/html" },
				}),
		} as unknown as typeof app.env.ASSETS;
		const html = await (await browser.get(path)).text();
		return html.match(
			/<p>枠<\/p><script type="application\/json" id="initial-me"[^>]*>(.*)<\/script><\/body>/,
		)?.[1];
	};

	test("アカウントの画面の HTML に、/api/me の答えを入れる", async () => {
		await createOwner();
		await owner.send("/api/account", { displayName: "</script><b>" }, "PATCH");
		const json = await initialMe(owner, "/account/apps");
		expect(json).not.toContain("<");
		expect(JSON.parse(json ?? "")).toEqual(
			await (await owner.get("/api/me")).json(),
		);
		// ほかの画面には、ログインしている人の情報を入れない
		expect(await initialMe(owner, "/terms")).toBeUndefined();

		app.db.exec("DELETE FROM sessions");
		expect(await initialMe(owner, "/account")).toBe(
			'{"ok":false,"code":"unauthenticated"}',
		);
	});

	test.each([
		["/signin", "ja-JP,ja;q=0.9,en;q=0.8", "/ja/signin/"],
		["/signin", "en-US,en;q=0.9,ja;q=0.8", "/signin/"],
		["/signin", "fr-FR,ja;q=0.5", "/ja/signin/"],
		["/signin", "", "/signin/"],
		["/signin?return_to=%2Faccount", "ja", "/ja/signin/"],
		// 知らせやエラーが出るときは、中身のない HTML から組み立てる
		["/signin?reauth=1", "ja", "/"],
		["/terms?x=1", "ja", "/ja/terms/"],
		["/signup", "en", "/"],
		["/signup", "ja", "/"],
		["/constructor", "ja", "/"],
	])("%s（%s）には %s の HTML を返す", async (path, language, expected) => {
		const asked: string[] = [];
		app.env.ASSETS = {
			fetch: async (request: Request) => {
				asked.push(new URL(request.url).pathname);
				return new Response("<p>", {
					headers: { "Content-Type": "text/html" },
				});
			},
		} as unknown as typeof app.env.ASSETS;
		await owner.request(path, { headers: { "accept-language": language } });
		expect(asked).toEqual([expected]);
	});

	test("JavaScript が動く前に送ったフォームは、画面を開き直すだけにする", async () => {
		const res = await owner.request("/signin?return_to=%2Faccount", {
			method: "POST",
			headers: { "sec-fetch-site": "same-origin" },
			body: "email=a&password=b",
		});
		expect(res.status).toBe(303);
		expect(res.headers.get("location")).toBe(
			`${ORIGIN}/signin?return_to=%2Faccount`,
		);
	});
});

test("画面には、script の nonce と一致する CSP などのヘッダを付ける", async () => {
	const res = await owner.get("/signin");
	const csp = res.headers.get("content-security-policy") ?? "";
	const nonce = csp.match(/'nonce-([^']+)'/)?.[1];
	expect(await res.text()).toContain(`<script nonce="${nonce}">`);
	expect(csp).toContain("frame-ancestors 'none'");
	expect(res.headers.get("cache-control")).toBe("no-store, no-transform");
	expect(res.headers.get("etag")).toBeNull();
	expect(res.headers.get("strict-transport-security")).toContain("max-age=");
	expect(res.headers.get("referrer-policy")).toBe("same-origin");
});

test("部品のファイルは使い回させ、無いファイルの代わりの画面は残させない", async () => {
	expect(
		(await owner.get("/assets/none.js")).headers.get("cache-control"),
	).toBe("no-store, no-transform");
	// 304 にも付けて、前の短い期限で持っているブラウザの期限を延ばす
	for (const status of [200, 304]) {
		app.env.ASSETS = {
			fetch: async () =>
				new Response(status === 200 ? "1" : null, {
					status,
					headers: { "Content-Type": "text/javascript" },
				}),
		} as unknown as typeof app.env.ASSETS;
		expect((await owner.get("/assets/a.js")).headers.get("cache-control")).toBe(
			"public, max-age=31536000, immutable",
		);
	}
});

test("IPv6 は /64 でまとめて数える", () => {
	const key = (ip: string) =>
		clientKey(new Request(ORIGIN, { headers: { "cf-connecting-ip": ip } }));
	expect(key("203.0.113.7")).toBe("203.0.113.7");
	expect(key("2001:db8:1:2:3:4:5:6")).toBe("2001:db8:1:2");
	expect(key("2001:db8::1")).toBe("2001:db8:0:0");
});
