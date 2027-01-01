// アカウントの持ち主だけが、パスワード、メール、ログイン中の端末を変えられること。

import {
	afterEach,
	beforeEach,
	describe,
	expect,
	setSystemTime,
	spyOn,
	test,
} from "bun:test";
import { Browser, codeOf, TestApp } from "./harness";

const EMAIL = "owner@example.com";
const PASSWORD = "correct horse 1";
const NEW_PASSWORD = "brand new pass 2";
const NEW_EMAIL = "new@example.com";
const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

let app: TestApp;
let owner: Browser;
let phone: Browser;
let stranger: Browser;
let logs: ReturnType<typeof spyOn>[];

beforeEach(async () => {
	app = new TestApp();
	owner = new Browser(app);
	phone = new Browser(app);
	stranger = new Browser(app);
	logs = [spyOn(console, "log"), spyOn(console, "error")].map((s) =>
		s.mockImplementation(() => {}),
	);
	await owner.signup(EMAIL, PASSWORD);
	await owner.get(app.lastLink());
	await owner.signin(EMAIL, PASSWORD);
	await phone.signin(EMAIL, PASSWORD);
});
afterEach(() => {
	setSystemTime();
	for (const s of logs) s.mockRestore();
});

const later = (ms: number) => setSystemTime(Date.now() + ms);
const isSignedIn = async (browser: Browser) =>
	(await browser.get("/api/me")).status === 200;
const canSignIn = async (email: string, password: string) =>
	(await stranger.signin(email, password)).status === 200;
const locationOf = async (browser: Browser, url: string) =>
	new URL((await browser.get(url)).headers.get("location") ?? "");

/** メールの本文にあるリンク */
const linkTo = (email: string) =>
	app.mails.findLast((m) => m.to === email)?.text.match(/https:\S+/)?.[0] ?? "";

describe("パスワードの変更", () => {
	const change = (currentPassword: unknown, newPassword: unknown) =>
		owner.send("/api/account/password", { currentPassword, newPassword });

	test("いまのパスワードが合えば変わり、ほかの端末はログアウトする", async () => {
		expect((await change(PASSWORD, NEW_PASSWORD)).status).toBe(200);
		expect(await isSignedIn(owner)).toBe(true);
		expect(await isSignedIn(phone)).toBe(false);
		expect(await canSignIn(EMAIL, PASSWORD)).toBe(false);
		expect(await canSignIn(EMAIL, NEW_PASSWORD)).toBe(true);
	});

	test.each([
		["違うとき", "wrong password 1", NEW_PASSWORD, "current_password_mismatch"],
		["ないとき", undefined, NEW_PASSWORD, "current_password_required"],
		[
			"合っていても、新しいほうが弱いとき",
			PASSWORD,
			"short1",
			"invalid_password",
		],
	])("いまのパスワードが%sは変わらない", async (_name, current, next, code) => {
		expect(await codeOf(await change(current, next))).toBe(code);
		expect(await isSignedIn(phone)).toBe(true);
		expect(await canSignIn(EMAIL, PASSWORD)).toBe(true);
	});

	test("Google だけの人が初めて決めるときは、サインインしたばかりに限る", async () => {
		app.db.exec("UPDATE users SET password_hash = 'external$google'");
		app.ageSessions(11 * MINUTE);
		expect(await codeOf(await change(undefined, NEW_PASSWORD))).toBe(
			"reauth_required",
		);
		expect(await canSignIn(EMAIL, NEW_PASSWORD)).toBe(false);
	});

	test("Google だけの人は、印の文字をパスワードにしてもログインできない", async () => {
		app.db.exec("UPDATE users SET password_hash = 'external$google'");
		expect(await canSignIn(EMAIL, "external$google")).toBe(false);
	});

	test("古い形で保存したパスワードは、ログインしたときに新しくする", async () => {
		const old = app.user(EMAIL)?.password_hash.replace("$3$", "$1$") ?? "";
		app.db.query("UPDATE users SET password_hash = ?").run(old);
		// p を変えたので、もう合わない。作り直しは、合ったときだけにする
		expect(await canSignIn(EMAIL, PASSWORD)).toBe(false);
		expect(app.user(EMAIL)?.password_hash).toBe(old);

		// python の hashlib で計算した値
		app.db
			.query("UPDATE users SET password_hash = ?")
			.run(
				"pbkdf2$1000$AAECAwQFBgcICQoLDA0ODw$qDjo8m2JCNKjk6iewiCh18lJ7KrjcUefOH0NpT2v_XE",
			);
		expect(await canSignIn(EMAIL, PASSWORD)).toBe(true);
		expect(app.user(EMAIL)?.password_hash).toStartWith("scrypt$32768$8$3$");
		expect(await canSignIn(EMAIL, PASSWORD)).toBe(true);
	});
});

describe("メールの変更", () => {
	const change = (newEmail: string) =>
		owner.send("/api/account/email", { newEmail });

	test("新しいメールのリンクを開くまで変わらず、前のメールにも知らせる", async () => {
		const sent = app.mails.length;
		await change(NEW_EMAIL);
		expect(
			app.mails
				.slice(sent)
				.map((m) => m.to)
				.sort(),
		).toEqual([NEW_EMAIL, EMAIL]);
		expect(app.user(EMAIL)).not.toBeNull();
		// 前のメールには、変更を進められるリンクを載せない
		expect(
			app.mails.slice(sent).find((m) => m.to === EMAIL)?.text,
		).not.toContain("token=");

		const to = await locationOf(owner, linkTo(NEW_EMAIL));
		expect(to.searchParams.get("email_change")).toBe("ok");
		expect(app.user(EMAIL)).toBeNull();
		expect(await canSignIn(NEW_EMAIL, PASSWORD)).toBe(true);
	});

	test("リンクは 1 回だけ、24 時間だけ使える", async () => {
		await change(NEW_EMAIL);
		const link = linkTo(NEW_EMAIL);
		await owner.get(link);
		await change(EMAIL);
		await owner.get(linkTo(EMAIL));
		const again = await locationOf(owner, link);
		expect(again.searchParams.get("email_change")).toBe("expired");
		expect(app.user(EMAIL)).not.toBeNull();

		await change(NEW_EMAIL);
		later(DAY + MINUTE);
		const late = await locationOf(owner, linkTo(NEW_EMAIL));
		expect(late.searchParams.get("email_change")).toBe("expired");
		expect(app.user(EMAIL)).not.toBeNull();
	});

	test("もう一度申し込むと、前のリンクは使えない", async () => {
		await change(NEW_EMAIL);
		const first = linkTo(NEW_EMAIL);
		await change("other@example.com");
		const to = await locationOf(owner, first);
		expect(to.searchParams.get("email_change")).toBe("expired");
	});

	test("ほかの人のメールには変えられない。待つ間に取られても奪わない", async () => {
		await change(NEW_EMAIL);
		await stranger.signup(NEW_EMAIL, NEW_PASSWORD);
		const other = app.user(NEW_EMAIL)?.id;
		const link = app.mails.find(
			(m) => m.to === NEW_EMAIL && m.text.includes("verify-email-change"),
		)?.text;
		const to = await locationOf(owner, link?.match(/https:\S+/)?.[0] ?? "");
		expect(to.searchParams.get("email_change")).toBe("taken");
		expect(app.user(NEW_EMAIL)?.id).toBe(other);
		expect(app.user(EMAIL)).not.toBeNull();

		expect(await codeOf(await change(NEW_EMAIL))).toBe("email_taken");
	});

	test("同じメールと、メールでない値は断る", async () => {
		expect(await codeOf(await change(EMAIL.toUpperCase()))).toBe(
			"email_unchanged",
		);
		expect(await codeOf(await change("nope"))).toBe("invalid_email");
	});

	test("トークンのないリンクでは何も起きない", async () => {
		const to = await locationOf(owner, "/verify-email-change");
		expect(to.searchParams.get("email_change")).toBe("missing_token");
	});
});

describe("メールのリンクの期限", () => {
	test("再設定のリンクは、1 時間を過ぎると使えず、パスワードは変わらない", async () => {
		await stranger.send("/api/reset/request", { email: EMAIL });
		const token = new URL(linkTo(EMAIL)).searchParams.get("token");
		later(HOUR + MINUTE);
		const res = await stranger.send("/api/reset/confirm", {
			token,
			password: NEW_PASSWORD,
		});
		expect(res.status).toBe(410);
		expect(await canSignIn(EMAIL, NEW_PASSWORD)).toBe(false);
	});

	test("再設定を 2 度頼むと、前のリンクは使えない", async () => {
		await stranger.send("/api/reset/request", { email: EMAIL });
		const token = new URL(linkTo(EMAIL)).searchParams.get("token");
		await stranger.send("/api/reset/request", { email: EMAIL });
		const body = { token, password: NEW_PASSWORD };
		expect((await stranger.send("/api/reset/confirm", body)).status).toBe(410);
	});

	test("弱いパスワードでは再設定できず、リンクはまだ使える", async () => {
		await stranger.send("/api/reset/request", { email: EMAIL });
		const token = new URL(linkTo(EMAIL)).searchParams.get("token");
		const confirm = (password: string) =>
			stranger.send("/api/reset/confirm", { token, password });
		expect(await codeOf(await confirm("short1"))).toBe("invalid_password");
		expect((await confirm(NEW_PASSWORD)).status).toBe(200);
	});

	test("登録の確認のリンクは、24 時間を過ぎると使えない", async () => {
		await stranger.signup(NEW_EMAIL, PASSWORD);
		const link = linkTo(NEW_EMAIL);
		later(DAY + MINUTE);
		const to = await locationOf(stranger, link);
		expect(to.searchParams.get("expired")).toBe("1");
		const res = await stranger.send("/api/verify/confirm", {
			token: new URL(link).searchParams.get("token"),
			password: PASSWORD,
		});
		expect(res.status).toBe(410);
		expect(app.user(NEW_EMAIL)?.email_verified).toBe(0);
	});

	test("確認を終えたリンクで、あとからパスワードを変えられない", async () => {
		await stranger.signup(NEW_EMAIL, PASSWORD);
		const link = linkTo(NEW_EMAIL);
		await stranger.get(link);
		const res = await stranger.send("/api/verify/confirm", {
			token: new URL(link).searchParams.get("token"),
			password: NEW_PASSWORD,
		});
		expect(res.status).toBe(410);
		expect(await canSignIn(NEW_EMAIL, NEW_PASSWORD)).toBe(false);
	});
});

describe("ログイン中の端末", () => {
	interface Session {
		id: string;
		isCurrent: boolean;
		ip: string | null;
		userAgent: string | null;
	}
	const sessions = async (browser: Browser) =>
		(
			(await (await browser.get("/api/sessions")).json()) as {
				sessions: Session[];
			}
		).sessions;

	test("今の端末が分かり、ほかの端末だけを切れる", async () => {
		const list = await sessions(owner);
		expect(list).toHaveLength(2);
		const other = list.filter((s) => !s.isCurrent);
		expect(other).toHaveLength(1);
		await owner.send(`/api/sessions/${other[0]?.id}/revoke`, {});
		expect(await isSignedIn(phone)).toBe(false);
		expect(await isSignedIn(owner)).toBe(true);
	});

	test("ほかの端末をまとめて切っても、他人のログインは切れない", async () => {
		await stranger.signup(NEW_EMAIL, PASSWORD);
		await stranger.get(app.lastLink());
		await stranger.signin(NEW_EMAIL, PASSWORD);
		const res = await owner.send("/api/sessions/revoke-others", {});
		expect(await res.json()).toEqual({ ok: true, revoked: 1 });
		expect(await isSignedIn(owner)).toBe(true);
		expect(await isSignedIn(phone)).toBe(false);
		expect(await isSignedIn(stranger)).toBe(true);
	});

	test("ログインは 30 日で切れる", async () => {
		later(30 * DAY - MINUTE);
		expect(await isSignedIn(owner)).toBe(true);
		later(2 * MINUTE);
		expect(await isSignedIn(owner)).toBe(false);
	});

	test("端末の種類と IP を残す", async () => {
		await stranger.request("/api/signin", {
			method: "POST",
			headers: {
				"content-type": "application/json",
				"sec-fetch-site": "same-origin",
				"user-agent": "Phone/1",
				"cf-connecting-ip": "203.0.113.7",
			},
			body: JSON.stringify({ email: EMAIL, password: PASSWORD }),
		});
		const current = (await sessions(stranger)).find((s) => s.isCurrent);
		expect(current).toMatchObject({ userAgent: "Phone/1", ip: "203.0.113.7" });
	});
});

test("画面に渡すアカウントの中身は、本人の今の状態", async () => {
	const me = await (await owner.get("/api/me")).json();
	expect(me).toEqual({
		ok: true,
		user: {
			id: app.user(EMAIL)?.id,
			email: EMAIL,
			emailVerified: true,
			displayName: null,
			avatarUrl: null,
		},
		login: { hasPassword: true, google: null },
	});
	app.db.run("UPDATE users SET email_verified = 0");
	expect(await (await owner.get("/api/me")).json()).toMatchObject({
		user: { emailVerified: false },
	});
});

describe("表示名と削除", () => {
	const nameOf = async () =>
		(
			(await (await owner.get("/api/me")).json()) as {
				user: { displayName: string | null };
			}
		).user.displayName;

	test("表示名は前後の空白を除き、60 文字までにし、空なら消す", async () => {
		const set = (displayName: unknown) =>
			owner.send("/api/account", { displayName }, "PATCH");
		await set(`  ${"あ".repeat(61)}  `);
		expect(await nameOf()).toBe("あ".repeat(60));
		await set("   ");
		expect(await nameOf()).toBeNull();
		await set(1);
		expect(await nameOf()).toBeNull();
	});

	test("確認に入れたメールが違えば、アカウントは消えない", async () => {
		const remove = (confirmEmail?: string) =>
			owner.send("/api/account", { confirmEmail }, "DELETE");
		for (const email of [undefined, "", "other@example.com"]) {
			expect(await codeOf(await remove(email))).toBe("confirm_email_mismatch");
		}
		expect(app.user(EMAIL)).not.toBeNull();
		expect((await remove(EMAIL)).status).toBe(200);
		expect(await isSignedIn(phone)).toBe(false);
	});
});
