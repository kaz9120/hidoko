import { afterEach, beforeEach, describe, expect, spyOn, test } from "bun:test";
import { Identity, validateAccessToken } from "../oauth/identity";
import { base64UrlSha256 } from "../tokens";
import {
	APP_ORIGIN,
	Browser,
	codeOf,
	ORIGIN,
	OTHER_RESOURCE,
	RESOURCE,
	TestApp,
} from "./harness";

const EMAIL = "owner@example.com";
const PASSWORD = "correct horse 1";
const VERIFIER = "v".repeat(64);

const THIRD_PARTY = "https://mcp-client.example.net/oauth/client.json";
const FIRST_PARTY = `${APP_ORIGIN}/oauth/client.json`;

/** クライアントが自分のドメインで公開している文書。 */
const documents: Record<string, object> = {
	[THIRD_PARTY]: {
		client_id: THIRD_PARTY,
		client_name: "MCP Client",
		redirect_uris: [
			"https://mcp-client.example.net/callback",
			"http://127.0.0.1/callback",
		],
		token_endpoint_auth_method: "none",
	},
	[FIRST_PARTY]: {
		client_id: FIRST_PARTY,
		client_name: "App",
		redirect_uris: [
			`${APP_ORIGIN}/auth/callback`,
			"https://elsewhere.example.net/callback",
		],
		token_endpoint_auth_method: "none",
	},
};

let app: TestApp;
let owner: Browser;
let mocks: { mockRestore(): void }[];

beforeEach(async () => {
	app = new TestApp();
	owner = new Browser(app);
	mocks = [
		spyOn(console, "log").mockImplementation(() => {}),
		spyOn(console, "error").mockImplementation(() => {}),
		spyOn(globalThis, "fetch").mockImplementation((async (
			input: RequestInfo | URL,
		) => {
			const url = input instanceof Request ? input.url : String(input);
			const body = documents[url];
			return body
				? Response.json(body)
				: new Response("not found", { status: 404 });
		}) as typeof fetch),
	];
	await owner.signup(EMAIL, PASSWORD);
	await owner.get(app.lastLink());
	await owner.signin(EMAIL, PASSWORD);
});
afterEach(() => {
	for (const m of mocks) m.mockRestore();
});

async function query(
	overrides: Record<string, string | undefined> = {},
): Promise<string> {
	const params = {
		response_type: "code",
		client_id: THIRD_PARTY,
		redirect_uri: "https://mcp-client.example.net/callback",
		code_challenge: await base64UrlSha256(VERIFIER),
		code_challenge_method: "S256",
		resource: RESOURCE,
		scope: "profile",
		state: "client-state",
		...overrides,
	};
	return new URLSearchParams(
		Object.entries(params).filter((e): e is [string, string] => e[1] != null),
	).toString();
}

const firstParty = {
	client_id: FIRST_PARTY,
	redirect_uri: `${APP_ORIGIN}/auth/callback`,
};

interface ConsentBody {
	redirectTo?: string;
	consent: {
		handle: string;
		clientName: string;
		clientDomain: string;
		redirectHost: string;
		redirectIsLoopback: boolean;
		scopes: string[];
		app: string;
		account: { id: string; email: string };
	};
}

async function begin(q: string, browser = owner): Promise<ConsentBody> {
	const res = await browser.send("/api/oauth/consent", { query: q });
	expect(res.status).toBe(200);
	return (await res.json()) as ConsentBody;
}

function decide(
	consent: ConsentBody["consent"],
	approve: boolean,
	browser = owner,
) {
	return browser.send("/api/oauth/consent/decide", {
		handle: consent.handle,
		accountId: consent.account.id,
		approve,
	});
}

/** 同意まで済ませ、クライアントへの戻り先を返す。 */
async function approve(
	overrides?: Record<string, string | undefined>,
): Promise<URL> {
	const { consent } = await begin(await query(overrides));
	const res = await decide(consent, true);
	expect(res.status).toBe(200);
	return new URL(((await res.json()) as ConsentBody).redirectTo ?? "");
}

/** クライアントのサーバーから送る、cookie も Origin もないリクエスト。 */
function tokenRequest(body: Record<string, string>): Promise<Response> {
	return app.fetch(
		new Request(`${ORIGIN}/oauth/token`, {
			method: "POST",
			headers: { "content-type": "application/x-www-form-urlencoded" },
			body: new URLSearchParams(body).toString(),
		}),
	);
}

function exchange(
	back: URL,
	overrides: Record<string, string> = {},
): Promise<Response> {
	return tokenRequest({
		grant_type: "authorization_code",
		client_id: THIRD_PARTY,
		redirect_uri: "https://mcp-client.example.net/callback",
		code: back.searchParams.get("code") ?? "",
		code_verifier: VERIFIER,
		...overrides,
	});
}

interface Tokens {
	access_token: string;
	refresh_token: string;
}

async function connect(): Promise<Tokens> {
	const res = await exchange(await approve());
	expect(res.status).toBe(200);
	return (await res.json()) as Tokens;
}

function validate(token: string, resource = RESOURCE) {
	return validateAccessToken(app.env, resource, token);
}

describe("認可の入口", () => {
	test("サインインしていなければ、済んだら続きに戻れる形でサインインへ送る", async () => {
		const path = `/oauth/authorize?${await query()}`;
		const visitor = new Browser(app);
		const res = await visitor.get(path);
		expect(res.status).toBe(302);
		const signin = new URL(res.headers.get("location") ?? "");
		expect(signin.pathname).toBe("/signin");
		const done = await visitor.signin(
			EMAIL,
			PASSWORD,
			signin.searchParams.get("return_to") ?? "",
		);
		expect(((await done.json()) as ConsentBody).redirectTo).toBe(path);
	});

	describe("途中で URL から続きの行き先が消えても", () => {
		const START = "correct horse 1";
		let visitor: Browser;
		let path: string;
		beforeEach(async () => {
			path = `/oauth/authorize?${await query()}`;
			visitor = new Browser(app);
			await visitor.get(path);
		});
		const redirectOf = async (res: Response) =>
			((await res.json()) as ConsentBody).redirectTo;

		test("新しく登録し、メールのリンクから続けると、続きに戻る", async () => {
			const email = "new@example.com";
			await visitor.signup(email, START);
			await visitor.get(app.lastLink());
			expect(await redirectOf(await visitor.signin(email, START))).toBe(path);
			// 使ったら忘れる
			expect(await redirectOf(await visitor.signin(email, START))).toBe("/");
		});

		test("パスワードを決め直すと、続きに戻る", async () => {
			await visitor.send("/api/reset/request", { email: EMAIL });
			const token = new URL(app.lastLink()).searchParams.get("token");
			await visitor.send("/api/reset/confirm", { token, password: START });
			expect(await redirectOf(await visitor.signin(EMAIL, START))).toBe(path);
		});

		test("トップから入り直した人は送らない", async () => {
			await visitor.get("/");
			expect(await redirectOf(await visitor.signin(EMAIL, PASSWORD))).toBe("/");
		});

		test("別のブラウザは送らない", async () => {
			const other = new Browser(app);
			expect(await redirectOf(await other.signin(EMAIL, PASSWORD))).toBe("/");
		});
	});

	test("作者以外のクライアントには同意画面を出す", async () => {
		const res = await owner.get(`/oauth/authorize?${await query()}`);
		expect(res.status).toBe(200);
		expect(res.headers.get("content-type")).toStartWith("text/html");
		expect(res.headers.get("x-frame-options")).toBe("DENY");
	});

	test("作者自身のアプリには同意を挟まずに戻す", async () => {
		const res = await owner.get(`/oauth/authorize?${await query(firstParty)}`);
		expect(res.status).toBe(302);
		const back = new URL(res.headers.get("location") ?? "");
		expect(back.origin).toBe(APP_ORIGIN);
		expect(back.searchParams.get("state")).toBe("client-state");
		expect(back.searchParams.get("iss")).toBe(ORIGIN);
		const tokens = await exchange(back, firstParty);
		expect(tokens.status).toBe(200);
	});

	test("作者のアプリを名乗っても、戻り先が別のドメインなら同意を挟む", async () => {
		const q = await query({
			...firstParty,
			redirect_uri: "https://elsewhere.example.net/callback",
		});
		expect((await owner.get(`/oauth/authorize?${q}`)).status).toBe(200);
		expect((await begin(q)).consent.redirectHost).toBe("elsewhere.example.net");
	});

	test("登録のない戻り先へは送らず、こちらの画面で断る", async () => {
		const q = await query({ redirect_uri: "https://evil.example/callback" });
		expect((await owner.get(`/oauth/authorize?${q}`)).status).toBe(200);
		const res = await owner.send("/api/oauth/consent", { query: q });
		expect(res.status).toBe(400);
		expect(await codeOf(res)).toBe("invalid_authorization_request");
	});

	test("確認できないクライアントを断る", async () => {
		const q = await query({ client_id: "https://unknown.example/client.json" });
		const res = await owner.send("/api/oauth/consent", { query: q });
		expect(res.status).toBe(400);
	});

	test.each([
		["PKCE がない", { code_challenge: undefined }],
		["PKCE が plain", { code_challenge_method: "plain" }],
		["暗黙フロー", { response_type: "token" }],
		["resource がない", { resource: undefined }],
		["知らない resource", { resource: "https://evil.example/mcp" }],
	])("%s の依頼は、コードを出さずにエラーで返す", async (_name, overrides) => {
		const res = await owner.send("/api/oauth/consent", {
			query: await query(overrides),
		});
		const text = await res.text();
		expect(text).not.toContain('consent":');
		expect(text).not.toContain("code=");
		expect(app.kv.size).toBe(1);
	});
});

describe("同意", () => {
	test("相手の素性と許可する範囲を見せ、知らない範囲は落とす", async () => {
		const { consent } = await begin(
			await query({
				redirect_uri: "http://127.0.0.1:43210/callback",
				scope: "profile admin",
			}),
		);
		expect(consent).toMatchObject({
			clientName: "MCP Client",
			clientDomain: "mcp-client.example.net",
			redirectHost: "127.0.0.1",
			redirectIsLoopback: true,
			scopes: ["profile"],
			app: "app",
			account: { email: EMAIL },
		});
	});

	test("拒否すると access_denied で戻す", async () => {
		const { consent } = await begin(await query());
		const res = await decide(consent, false);
		const back = new URL(((await res.json()) as ConsentBody).redirectTo ?? "");
		expect(back.searchParams.get("error")).toBe("access_denied");
		expect(back.searchParams.get("code")).toBeNull();
	});

	test("引換券は 1 回だけ、開いたブラウザでだけ使える", async () => {
		const { consent } = await begin(await query());
		const other = new Browser(app);
		await other.signin(EMAIL, PASSWORD);
		expect((await decide(consent, true, other)).status).toBe(400);
		expect((await decide(consent, true)).status).toBe(200);
		expect((await decide(consent, true)).status).toBe(400);
	});

	test("途中でアカウントが変わっていたら許可しない", async () => {
		const { consent } = await begin(await query());
		await owner.signup("second@example.com", PASSWORD);
		await owner.get(app.lastLink());
		await owner.signin("second@example.com", PASSWORD);
		expect((await decide(consent, true)).status).toBe(409);
	});

	test("他サイトから許可を送らせない", async () => {
		const { consent } = await begin(await query());
		const res = await owner.request("/api/oauth/consent/decide", {
			method: "POST",
			headers: {
				"content-type": "application/json",
				"sec-fetch-site": "same-site",
			},
			body: JSON.stringify({
				handle: consent.handle,
				accountId: consent.account.id,
				approve: true,
			}),
		});
		expect(res.status).toBe(403);
	});
});

describe("トークン", () => {
	test("許可した範囲の情報だけをアプリに渡す", async () => {
		const { access_token } = await connect();
		const account = await validate(access_token);
		expect(account?.scope).toEqual(["profile"]);
		expect(account?.props).toEqual({
			userId: app.user(EMAIL)?.id ?? "",
			displayName: null,
			avatarUrl: null,
		});
	});

	test("別のアプリでは使えない", async () => {
		const { access_token } = await connect();
		expect(await validate(access_token, OTHER_RESOURCE)).toBeNull();
	});

	test("PKCE の検証に失敗するとトークンを出さない", async () => {
		const res = await exchange(await approve(), {
			code_verifier: "w".repeat(64),
		});
		expect(res.status).toBe(400);
	});

	test("使い終えたコードがもう一度使われたら、出したトークンも無効にする", async () => {
		const back = await approve();
		const { access_token } = (await (await exchange(back)).json()) as Tokens;
		expect((await exchange(back)).status).toBe(400);
		expect(await validate(access_token)).toBeNull();
	});

	test("更新すると新しいトークンになる", async () => {
		const first = await connect();
		const res = await tokenRequest({
			grant_type: "refresh_token",
			client_id: THIRD_PARTY,
			refresh_token: first.refresh_token,
		});
		expect(res.status).toBe(200);
		const next = (await res.json()) as Tokens;
		expect(next.refresh_token).not.toBe(first.refresh_token);
		expect(await validate(next.access_token)).not.toBeNull();
	});

	test("トークンは平文で保存しない", async () => {
		const tokens = await connect();
		const stored = JSON.stringify([...app.kv]);
		expect(stored).not.toContain(tokens.access_token);
		expect(stored).not.toContain(tokens.refresh_token);
	});

	test("回数制限を超えると 429 を返す", async () => {
		app.exhausted.add("RL_TOKEN");
		expect((await tokenRequest({})).status).toBe(429);
	});
});

describe("取り消し", () => {
	async function connections() {
		const res = await owner.get("/api/connections");
		return ((await res.json()) as { connections: { id: string }[] })
			.connections;
	}

	test("一覧に出て、切るとすぐに使えなくなる", async () => {
		const { access_token } = await connect();
		const [item] = await connections();
		expect(item).toMatchObject({
			clientName: "MCP Client",
			clientDomain: "mcp-client.example.net",
			app: "app",
			scopes: ["profile"],
		});
		await owner.send(`/api/connections/${item?.id}/revoke`, {});
		expect(await connections()).toEqual([]);
		expect(await validate(access_token)).toBeNull();
	});

	test("同じアプリに何度つないでも 1 行にまとまり、まとめて切れる", async () => {
		const first = await connect();
		const second = await connect();
		const items = await connections();
		expect(items).toHaveLength(1);
		await owner.send(`/api/connections/${items[0]?.id}/revoke`, {});
		expect(await connections()).toEqual([]);
		expect(await validate(first.access_token)).toBeNull();
		expect(await validate(second.access_token)).toBeNull();
	});

	test("他人の接続は見えず、切れない", async () => {
		const { access_token } = await connect();
		const [item] = await connections();
		const other = new Browser(app);
		await other.signup("other@example.com", PASSWORD);
		await other.get(app.lastLink());
		await other.signin("other@example.com", PASSWORD);
		const seen = await (await other.get("/api/connections")).json();
		expect(seen).toMatchObject({ connections: [] });
		await other.send(`/api/connections/${item?.id}/revoke`, {});
		expect(await validate(access_token)).not.toBeNull();
	});

	test("パスワードの再設定で、つないだアプリも切れる", async () => {
		const { access_token } = await connect();
		await owner.send("/api/reset/request", { email: EMAIL });
		const token = new URL(app.lastLink()).searchParams.get("token");
		await owner.send("/api/reset/confirm", {
			token,
			password: "another horse 2",
		});
		expect(await validate(access_token)).toBeNull();
	});

	test("2 台目の端末をつないでも、1 台目は切れない", async () => {
		const first = await connect();
		const second = await connect();
		expect(await validate(first.access_token)).not.toBeNull();
		expect(await validate(second.access_token)).not.toBeNull();
	});

	test("アプリは、アカウントが削除されたかを確かめられる", async () => {
		const identity = new Identity({} as never, app.env);
		const id = app.user(EMAIL)?.id ?? "";
		expect(await identity.userExists(id)).toBe(true);
		await owner.send("/api/account", { confirmEmail: EMAIL }, "DELETE");
		expect(await identity.userExists(id)).toBe(false);
	});

	test("パスワードの変更で、つないだアプリも切れる", async () => {
		const { access_token } = await connect();
		await owner.send("/api/account/password", {
			currentPassword: PASSWORD,
			newPassword: "another horse 2",
		});
		expect(await validate(access_token)).toBeNull();
	});

	test("アカウントを消すと、KV に残ったトークンも通らない", async () => {
		const { access_token } = await connect();
		const before = new Map(app.kv);
		await owner.send("/api/account", { confirmEmail: EMAIL }, "DELETE");
		expect([...app.kv.keys()].filter((k) => k.startsWith("token:"))).toEqual(
			[],
		);
		for (const [key, value] of before) app.kv.set(key, value);
		expect(await validate(access_token)).toBeNull();
	});
});

test("認可サーバーの情報を公開する", async () => {
	const res = await app.fetch(
		new Request(`${ORIGIN}/.well-known/oauth-authorization-server`),
	);
	expect(res.status).toBe(200);
	const metadata = (await res.json()) as Record<string, unknown>;
	expect(metadata).toMatchObject({
		issuer: ORIGIN,
		authorization_endpoint: `${ORIGIN}/oauth/authorize`,
		token_endpoint: `${ORIGIN}/oauth/token`,
		code_challenge_methods_supported: ["S256"],
		client_id_metadata_document_supported: true,
	});
	expect(metadata.registration_endpoint).toBeUndefined();
});
