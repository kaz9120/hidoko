// Worker 全体を、メモリ上の D1、R2、Durable Object と、アカウントのサイトの代わりにつないで
// 動かす土台。

import { Database, type SQLQueryBindings } from "bun:sqlite";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import app, { LoginSession, Viewing } from "../app";
import type { Env } from "../types";

export const ORIGIN = "https://studio.example.test";
/** 書いた人のコードを閉じ込めて配るところ */
export const DECK = `${ORIGIN}/_deck`;
export const SLIDES = "https://slides.example.test";
export const ID_ORIGIN = "https://id.example.test";

const CTX = { waitUntil: () => {} } as unknown as ExecutionContext;

/** D1 の API のうち、Worker が使う分だけを bun:sqlite に載せ替える。 */
function fakeD1(db: Database) {
	const prepare = (sql: string, args: SQLQueryBindings[] = []) => ({
		bind: (...next: SQLQueryBindings[]) => prepare(sql, next),
		run: async () => db.query(sql).run(...args),
		first: async () => db.query(sql).get(...args),
		all: async () => ({ results: db.query(sql).all(...args) }),
		runNow: () => ({ meta: { changes: db.query(sql).run(...args).changes } }),
	});
	return {
		prepare,
		batch: async (statements: ReturnType<typeof prepare>[]) =>
			db.transaction(() => statements.map((s) => s.runNow()))(),
	};
}

/** R2 の代わり。 */
class FakeBucket {
	objects = new Map<string, { bytes: Uint8Array; contentType: string }>();
	put = async (
		key: string,
		body: string | Uint8Array,
		options?: { httpMetadata: { contentType: string } },
	) => {
		const bytes =
			typeof body === "string" ? new TextEncoder().encode(body) : body;
		this.objects.set(key, {
			bytes,
			contentType: options?.httpMetadata.contentType ?? "",
		});
	};
	get = async (key: string) => {
		const found = this.objects.get(key);
		if (!found) return null;
		const { bytes, contentType } = found;
		return {
			body: bytes,
			size: bytes.byteLength,
			httpEtag: `"${key}"`,
			httpMetadata: { contentType },
			text: async () => new TextDecoder().decode(bytes),
			arrayBuffer: async () => bytes.slice().buffer,
		};
	};
	delete = async (keys: string[]) => {
		for (const key of keys) this.objects.delete(key);
	};
	list = async ({ prefix }: { prefix: string }) => ({
		objects: [...this.objects.keys()]
			.filter((key) => key.startsWith(prefix))
			.map((key) => ({ key })),
		// "/" までで区切った、1 段下の置き場
		delimitedPrefixes: [
			...new Set(
				[...this.objects.keys()].flatMap((key) =>
					key.startsWith(prefix) && key.indexOf("/", prefix.length) > 0
						? [key.slice(0, key.indexOf("/", prefix.length) + 1)]
						: [],
				),
			),
		],
		truncated: false,
	});
}

/** ログインの Durable Object が使う保存領域。 */
class FakeStorage {
	private data = new Map<string, unknown>();
	get = async (key: string) => structuredClone(this.data.get(key));
	put = async (key: string | Record<string, unknown>, value?: unknown) => {
		const entries = typeof key === "string" ? { [key]: value } : key;
		for (const [k, v] of Object.entries(entries)) this.data.set(k, v);
	};
	deleteAll = async () => this.data.clear();
	getAlarm = async () => null;
	setAlarm = async () => {};
	deleteAlarm = async () => {};
}

/** アカウントのサイト。認可コードとトークンの代わりに、名前をそのまま使う。 */
class FakeIdSite {
	users = new Set(["ann", "bob"]);

	fetch = async (request: Request) => {
		const body = new URLSearchParams(await request.text());
		const user = body.get("code") ?? "";
		return this.users.has(user)
			? Response.json({
					access_token: `api:${user}`,
					refresh_token: `refresh:${user}`,
				})
			: Response.json({ error: "invalid_grant" }, { status: 400 });
	};
	validateToken = async (resource: string, token: string) => {
		const [kind, user = ""] = token.split(":");
		return resource === `${ORIGIN}/${kind}` && this.users.has(user)
			? {
					audience: resource,
					props: { userId: user, email: `${user}@example.com` },
				}
			: null;
	};
	userExists = async (id: string) => this.users.has(id);
}

export class TestApp {
	idSite = new FakeIdSite();
	db = new Database(":memory:");
	bucket = new FakeBucket();
	limited = false;
	/** 共有したあとの、画像と PDF を頼まれた作品と、直したあとに作り直しを頼まれた作品 */
	started: string[] = [];
	edited: string[] = [];
	private sessions = new Map<string, LoginSession>();
	private viewings = new Map<string, Viewing>();

	constructor() {
		const dir = join(import.meta.dir, "../../migrations");
		for (const file of readdirSync(dir).sort()) {
			this.db.exec(readFileSync(join(dir, file), "utf8"));
		}
		this.db.run("INSERT INTO members (user_id) VALUES ('ann')");
	}

	readonly env = {
		ASSETS: {
			fetch: async (input: Request | URL) => {
				const { pathname } = new URL(input instanceof URL ? input : input.url);
				return /^\/($|_stage\/)/.test(pathname)
					? new Response(`asset ${pathname}`)
					: new Response("", { status: 404 });
			},
		},
		DB: fakeD1(this.db),
		FILES: this.bucket,
		LOGIN_SESSION: {
			idFromName: (name: string) => name,
			get: (name: string) => {
				const found =
					this.sessions.get(name) ??
					new LoginSession({ storage: new FakeStorage() } as never, this.env);
				this.sessions.set(name, found);
				return found;
			},
		},
		RELEASE_FILES: {
			idFromName: (name: string) => name,
			get: () => ({
				start: async (id: string) => this.started.push(id),
				edited: async (id: string) => this.edited.push(id),
			}),
		},
		VIEWING: {
			idFromName: (name: string) => name,
			get: (name: string) => {
				const found =
					this.viewings.get(name) ?? new Viewing({} as never, this.env);
				this.viewings.set(name, found);
				return found;
			},
		},
		IDENTITY: this.idSite,
		ID_SITE: this.idSite,
		RL_CLIENT: { limit: async () => ({ success: !this.limited }) },
		CF_VERSION_METADATA: { id: "v1" },
		PUBLIC_ORIGIN: ORIGIN,
		SLIDES_ORIGIN: SLIDES,
		EMBED_ORIGIN: SLIDES,
		ID_ORIGIN,
		OAUTH_CLIENT_ID: "",
	} as unknown as Env;

	fetch = (input: Request | string, init?: RequestInit) =>
		app.fetch(
			new Request(input, init) as Parameters<typeof app.fetch>[0],
			this.env,
			CTX,
		);

	/** ログインした端末から呼ぶ */
	async device(user: string) {
		const jar = new Map<string, string>();
		const request = async (path: string, init: RequestInit = {}) => {
			const headers = new Headers({
				"sec-fetch-site": "same-origin",
				...(init.headers as Record<string, string>),
				cookie: [...jar].map(([k, v]) => `${k}=${v}`).join("; "),
			});
			const res = await this.fetch(`${ORIGIN}${path}`, { ...init, headers });
			for (const line of res.headers.getSetCookie()) {
				const [name = "", value = ""] = line.split(";")[0]?.split("=") ?? [];
				jar.set(name, value);
			}
			return res;
		};
		const start = await request("/auth/login");
		const state = new URL(start.headers.get("location") ?? "").searchParams.get(
			"state",
		);
		await request(
			`/auth/callback?${new URLSearchParams({ code: user, state: state ?? "", iss: ID_ORIGIN })}`,
		);
		return {
			request,
			send: (method: string, path: string, body?: unknown) =>
				request(path, {
					method,
					body: typeof body === "string" ? body : JSON.stringify(body),
				}),
		};
	}
}
