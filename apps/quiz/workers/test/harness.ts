// Worker 全体を、メモリ上の Durable Object と、アカウントのサイトの代わりにつないで動かす土台。

import { Database } from "bun:sqlite";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import app, { LoginSession, StudyData } from "../app";
import type { Env } from "../types";

export const ORIGIN = "https://quiz.example.test";
export const ID_ORIGIN = "https://id.example.test";

const CTX = { waitUntil: () => {} } as unknown as ExecutionContext;

/** Durable Object の保存領域のうち、Worker が使う分だけをメモリに載せ替える。 */
class FakeStorage {
	data = new Map<string, unknown>();
	alarm: number | null = null;

	async get(key: string | string[]) {
		if (!Array.isArray(key)) return structuredClone(this.data.get(key));
		return new Map(
			key.flatMap((k) => (this.data.has(k) ? [[k, this.data.get(k)]] : [])),
		);
	}
	async put(key: string | Record<string, unknown>, value?: unknown) {
		const entries = typeof key === "string" ? { [key]: value } : key;
		if (Object.keys(entries).length > 128) throw new Error("128 件まで");
		for (const [k, v] of Object.entries(entries)) {
			this.data.set(k, structuredClone(v));
		}
	}
	async delete(keys: string[]) {
		for (const k of keys) this.data.delete(k);
	}
	async deleteAll() {
		this.data.clear();
		this.alarm = null;
	}
	async list({ prefix }: { prefix: string }) {
		return new Map([...this.data].filter(([k]) => k.startsWith(prefix)));
	}
	getAlarm = async () => this.alarm;
	setAlarm = async (at: number) => {
		this.alarm = at;
	};
	deleteAlarm = async () => {
		this.alarm = null;
	};
}

class FakeNamespace<T> {
	objects = new Map<string, { object: T; storage: FakeStorage }>();
	constructor(private create: (ctx: { storage: FakeStorage }) => T) {}

	idFromName = (name: string) => name;
	get = (name: string) => {
		let entry = this.objects.get(name);
		if (!entry) {
			const storage = new FakeStorage();
			entry = { object: this.create({ storage }), storage };
			this.objects.set(name, entry);
		}
		return entry.object;
	};
}

/** D1 の API のうち、Worker が使う分だけを bun:sqlite に載せ替える。 */
function fakeD1(db: Database) {
	return {
		prepare: (sql: string) => ({
			bind: (...args: (string | number)[]) => ({
				run: () => db.query(sql).run(...args),
			}),
		}),
		batch: async (stmts: { run: () => unknown }[]) =>
			db.transaction(() => stmts.map((s) => s.run()))(),
	};
}

/** アカウントのサイト。認可コードの代わりに、メールアドレスをそのまま使う。 */
class FakeIdSite {
	users = new Set(["a@example.com", "b@example.com"]);
	access = new Map<string, string>();
	/** MCP クライアントに出したトークン。画面のトークンとは宛先が違う */
	mcpAccess = new Map<string, string>();
	refresh = new Map<string, string>();
	requests: URLSearchParams[] = [];
	private count = 0;

	private issue(user: string) {
		this.count += 1;
		this.access.set(`access-${this.count}`, user);
		this.refresh.set(`refresh-${this.count}`, user);
		return Response.json({
			access_token: `access-${this.count}`,
			refresh_token: `refresh-${this.count}`,
		});
	}

	fetch = async (request: Request) => {
		const body = new URLSearchParams(await request.text());
		this.requests.push(body);
		const revoked = body.get("token");
		if (revoked) {
			this.refresh.delete(revoked);
			return new Response(null);
		}
		const refresh = body.get("refresh_token");
		const user = refresh ? this.refresh.get(refresh) : body.get("code");
		if (refresh) this.refresh.delete(refresh);
		return user && this.users.has(user)
			? this.issue(user)
			: Response.json({ error: "invalid_grant" }, { status: 400 });
	};

	validateToken = async (resource: string, token: string) => {
		const issued = {
			[`${ORIGIN}/api`]: this.access,
			[`${ORIGIN}/mcp`]: this.mcpAccess,
		}[resource];
		const user = issued?.get(token);
		return user && this.users.has(user)
			? { audience: resource, props: { userId: `id-of-${user}`, email: user } }
			: null;
	};

	userExists = async (id: string) => this.users.has(id.replace(/^id-of-/, ""));
}

export class TestApp {
	idSite = new FakeIdSite();
	limited = false;
	/** 解答の数の制限に使われた、重みの合計 */
	counted = 0;
	stats = new Database(":memory:");
	constructor() {
		const dir = join(import.meta.dir, "../../migrations");
		for (const file of readdirSync(dir).sort()) {
			this.stats.exec(readFileSync(join(dir, file), "utf8"));
		}
	}
	sessions = new FakeNamespace(
		(ctx) => new LoginSession(ctx as never, this.env),
	);
	study = new FakeNamespace((ctx) => new StudyData(ctx as never, this.env));
	/** cookie を持たない相手からの依頼。MCP クライアントなど */
	fetch = (request: Request) => app.fetch(request, this.env, CTX);
	readonly env = {
		ASSETS: { fetch: async () => new Response("page") },
		LOGIN_SESSION: this.sessions,
		STUDY_DATA: this.study,
		IDENTITY: this.idSite,
		ID_SITE: this.idSite,
		QUESTION_STATS: fakeD1(this.stats),
		RL_CLIENT: { limit: async () => ({ success: !this.limited }) },
		RL_ANSWERS: {
			limit: async ({ delta }: { delta: number }) => {
				const success = this.counted < 100;
				if (success) this.counted += delta;
				return { success };
			},
		},
		PUBLIC_ORIGIN: ORIGIN,
		ID_ORIGIN,
		OAUTH_CLIENT_ID: "",
	} as unknown as Env;
}

/** cookie を持つ端末 1 台分。 */
export class Device {
	cookies = new Map<string, string>();
	constructor(private app: TestApp) {}

	async request(path: string, init: RequestInit = {}): Promise<Response> {
		const headers = new Headers(init.headers);
		headers.set(
			"cookie",
			[...this.cookies].map(([k, v]) => `${k}=${v}`).join("; "),
		);
		if (!headers.has("sec-fetch-site")) {
			headers.set("sec-fetch-site", "same-origin");
		}
		const res = await app.fetch(
			new Request(new URL(path, ORIGIN), { ...init, headers }),
			this.app.env,
			CTX,
		);
		for (const line of res.headers.getSetCookie()) {
			const [pair = "", ...attrs] = line.split("; ");
			const eq = pair.indexOf("=");
			if (attrs.includes("Max-Age=0")) this.cookies.delete(pair.slice(0, eq));
			else this.cookies.set(pair.slice(0, eq), pair.slice(eq + 1));
		}
		return res;
	}

	post(path: string, body: unknown, headers?: Record<string, string>) {
		return this.request(path, {
			method: "POST",
			body: JSON.stringify(body),
			headers,
		});
	}

	/** アカウントのサイトでログインして戻ってくる。戻った先の URL を返す。 */
	async login(
		user: string,
		overrides: Record<string, string> = {},
		path = "/auth/login",
	) {
		return this.finishLogin(user, await this.startLogin(path), overrides);
	}

	/** ログインを始め、その state を返す */
	async startLogin(path: string) {
		const start = await this.request(path);
		const authorize = new URL(start.headers.get("location") ?? "");
		return authorize.searchParams.get("state") ?? "";
	}

	async finishLogin(
		user: string,
		state: string,
		overrides: Record<string, string> = {},
	) {
		const res = await this.request(
			`/auth/callback?${new URLSearchParams({
				code: user,
				state,
				iss: ID_ORIGIN,
				...overrides,
			})}`,
		);
		return res.headers.get("location");
	}
}
