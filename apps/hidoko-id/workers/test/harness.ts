// Worker 全体を、実際の migrations を当てたメモリ上の SQLite につないで動かす土台。

import { Database } from "bun:sqlite";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import app from "../app";
import type { Env } from "../types";

export const ORIGIN = "https://id.example.test";
export const APP_ORIGIN = "https://app.example.test";
export const RESOURCE = "https://app.example.test/mcp";
export const OTHER_RESOURCE = "https://other.example.test/mcp";

/** D1 の API のうち、Worker が使う分だけを bun:sqlite に載せ替える。 */
function fakeD1(db: Database) {
	const prepare = (sql: string) => {
		let args: (string | number | null | Uint8Array)[] = [];
		const exec = () => {
			const before = db.query("SELECT total_changes() AS n").get() as {
				n: number;
			};
			const results = db.query(sql).all(...args);
			const after = db.query("SELECT total_changes() AS n").get() as {
				n: number;
			};
			return { results, success: true, meta: { changes: after.n - before.n } };
		};
		const stmt = {
			bind(...values: (string | number | null | ArrayBuffer)[]) {
				args = values.map((v) =>
					v instanceof ArrayBuffer ? new Uint8Array(v) : v,
				);
				return stmt;
			},
			exec,
			run: async () => exec(),
			all: async () => exec(),
			first: async () => exec().results[0] ?? null,
		};
		return stmt;
	};
	return {
		prepare,
		batch: async (stmts: { exec: () => unknown }[]) =>
			db.transaction(() => stmts.map((s) => s.exec()))(),
	};
}

/** KV の API のうち、workers-oauth-provider が使う分だけをメモリに載せ替える。 */
function fakeKV(store: Map<string, { value: string; metadata: unknown }>) {
	return {
		get: async (key: string, options?: { type?: string }) => {
			const value = store.get(key)?.value ?? null;
			return value && options?.type === "json" ? JSON.parse(value) : value;
		},
		put: async (
			key: string,
			value: string,
			options?: { metadata?: unknown },
		) => {
			store.set(key, { value, metadata: options?.metadata });
		},
		delete: async (key: string) => {
			store.delete(key);
		},
		list: async ({ prefix = "" }: { prefix?: string } = {}) => ({
			keys: [...store]
				.filter(([name]) => name.startsWith(prefix))
				.map(([name, { metadata }]) => ({ name, metadata })),
			list_complete: true,
		}),
	};
}

export interface SentMail {
	to: string;
	subject: string;
	text: string;
}

export class TestApp {
	db = new Database(":memory:");
	kv = new Map<string, { value: string; metadata: unknown }>();
	mails: SentMail[] = [];
	/** 使い切ったことにする回数制限の binding 名。 */
	exhausted = new Set<string>();
	private pending: Promise<unknown>[] = [];
	readonly env: Env;

	constructor() {
		this.db.exec("PRAGMA foreign_keys = ON");
		const dir = join(import.meta.dir, "../../migrations");
		for (const file of readdirSync(dir).sort()) {
			this.db.exec(readFileSync(join(dir, file), "utf8"));
		}
		const limiter = (name: string) => ({
			limit: async () => ({ success: !this.exhausted.has(name) }),
		});
		this.env = {
			DB: fakeD1(this.db),
			EMAIL: { send: async (mail: SentMail) => this.mails.push(mail) },
			ASSETS: {
				fetch: async () =>
					new Response("<!doctype html><script>1</script>", {
						headers: { "Content-Type": "text/html", ETag: '"x"' },
					}),
			},
			RL_IP: limiter("RL_IP"),
			RL_ACCOUNT: limiter("RL_ACCOUNT"),
			RL_MAIL: limiter("RL_MAIL"),
			RL_TOKEN: limiter("RL_TOKEN"),
			OAUTH_KV: fakeKV(this.kv),
			OAUTH_RESOURCES: `app=${RESOURCE},other=${OTHER_RESOURCE}`,
			FIRST_PARTY_ORIGINS: APP_ORIGIN,
			PUBLIC_BASE_URL: ORIGIN,
			EMAIL_DEV_LOG: "false",
			GOOGLE_CLIENT_ID: "client-id",
			GOOGLE_CLIENT_SECRET: "client-secret",
		} as unknown as Env;
	}

	async fetch(request: Request): Promise<Response> {
		const ctx = {
			waitUntil: (p: Promise<unknown>) => this.pending.push(p),
		} as unknown as ExecutionContext;
		const res = await app.fetch(request as never, this.env, ctx);
		await Promise.all(this.pending.splice(0));
		return res;
	}

	async runCron(): Promise<void> {
		await app.scheduled({} as ScheduledController, this.env);
	}

	/** 最後に届いたメールの本文にあるリンク。 */
	lastLink(): string {
		const link = this.mails.at(-1)?.text.match(/https:\S+/)?.[0];
		if (!link) throw new Error("リンクのあるメールが届いていない");
		return link;
	}

	user(email: string) {
		return this.db.query("SELECT * FROM users WHERE email = ?").get(email) as {
			id: string;
			email_verified: number;
			password_hash: string;
		} | null;
	}

	/** 全セッションを、指定した時間だけ前にサインインしたことにする。 */
	ageSessions(ms: number): void {
		this.db.query("UPDATE sessions SET created_at = created_at - ?").run(ms);
	}
}

/** cookie を持つブラウザ 1 つ分。 */
export class Browser {
	cookies = new Map<string, string>();
	constructor(private app: TestApp) {}

	async request(
		path: string,
		init: {
			method?: string;
			headers?: Record<string, string>;
			body?: string;
		} = {},
	): Promise<Response> {
		const cookie = [...this.cookies].map(([k, v]) => `${k}=${v}`).join("; ");
		const res = await this.app.fetch(
			new Request(new URL(path, ORIGIN), {
				...init,
				headers: { ...(cookie ? { cookie } : {}), ...init.headers },
			}),
		);
		for (const line of res.headers.getSetCookie()) {
			const [pair = "", ...attrs] = line.split("; ");
			const eq = pair.indexOf("=");
			const name = pair.slice(0, eq);
			if (attrs.includes("Max-Age=0")) this.cookies.delete(name);
			else this.cookies.set(name, pair.slice(eq + 1));
		}
		return res;
	}

	get(path: string): Promise<Response> {
		return this.request(path);
	}

	/** このサイトの画面から送った JSON のリクエスト。 */
	send(path: string, body: unknown, method = "POST"): Promise<Response> {
		return this.request(path, {
			method,
			headers: {
				"content-type": "application/json",
				"sec-fetch-site": "same-origin",
			},
			body: JSON.stringify(body),
		});
	}

	signup(email: string, password: string): Promise<Response> {
		return this.send("/api/signup", { email, password, termsAccepted: true });
	}

	signin(email: string, password: string, returnTo?: string) {
		return this.send("/api/signin", { email, password, returnTo });
	}
}

export async function codeOf(res: Response): Promise<string | undefined> {
	return ((await res.json()) as { code?: string }).code;
}
