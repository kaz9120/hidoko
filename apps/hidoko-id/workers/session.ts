import { waitUntil } from "cloudflare:workers";
import { readHostCookie, serializeHostCookie } from "./cookies";
import { now, randomToken, sha256Hex } from "./tokens";
import type { Env } from "./types";

const SESSION_COOKIE = "hidoko_session";
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 日

export interface SessionUser {
	id: string;
	email: string;
	emailVerified: boolean;
	displayName: string | null;
	avatarUrl: string | null;
	/** このセッションでサインインした時刻。重要な操作の前に再認証が要るかの判定に使う。 */
	authenticatedAt: number;
}

/** セッションと、その持ち主 */
interface SessionRow {
	created_at: number;
	expires_at: number;
	last_seen_at: number | null;
	user_id: string;
	email: string;
	email_verified: number;
	display_name: string | null;
	avatar_url: string | null;
}

/**
 * リクエストから user_agent と IP を取り出す（保存時の追加情報用）。
 * IP は Cloudflare が付ける CF-Connecting-IP だけを使う（X-Forwarded-For は詐称できる）。
 */
function extractClientMeta(request: Request): {
	userAgent: string | null;
	ip: string | null;
} {
	const userAgent = request.headers.get("user-agent") || null;
	const ip = request.headers.get("cf-connecting-ip") || null;
	return { userAgent, ip };
}

/**
 * 新しいセッションを発行し、cookie 用の文字列も返す。
 * セッション ID は乱数を SHA-256 ハッシュしたものを DB に保存し、cookie には平文を載せる。
 */
export async function createSession(
	env: Env,
	userId: string,
	request: Request,
): Promise<{ cookie: string }> {
	const token = randomToken();
	const id = await sessionIdOf(token);
	const t = now();
	const expiresAt = t + SESSION_TTL_MS;
	const meta = extractClientMeta(request);
	const insert = env.DB.prepare(
		"INSERT INTO sessions (id, user_id, created_at, expires_at, user_agent, ip, last_seen_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
	).bind(id, userId, t, expiresAt, meta.userAgent, meta.ip, t);
	// サインインし直したら前のセッションは捨てる。DB との往復は 1 回にまとめる。
	const old = readSessionToken(request);
	await env.DB.batch(
		old ? [deleteSession(env, await sessionIdOf(old)), insert] : [insert],
	);
	return {
		cookie: serializeHostCookie(
			request,
			SESSION_COOKIE,
			token,
			Math.floor(SESSION_TTL_MS / 1000),
		),
	};
}

/** セッション cookie を消すための `Set-Cookie` 値。 */
export function clearSessionCookie(request: Request): string {
	return serializeHostCookie(request, SESSION_COOKIE, "", 0);
}

/** Cookie ヘッダから session token を取り出す。 */
export function readSessionToken(request: Request): string | null {
	return readHostCookie(request, SESSION_COOKIE);
}

// "v2:" は、親ドメイン（.y-kaz.com）で配っていた頃のトークンを通さないための印。
function sessionIdOf(token: string): Promise<string> {
	return sha256Hex(`v2:${token}`);
}

/**
 * トークンから現在のセッション・ユーザーを引く。期限切れなら null。
 * 読み出すついでに last_seen_at をたまに更新したいが、毎リクエスト書き込みは
 * D1 負荷になるので 5 分以上経っている時だけ touch する。
 */
export async function loadSession(
	env: Env,
	token: string | null,
): Promise<SessionUser | null> {
	if (!token) return null;
	const id = await sessionIdOf(token);
	const row = await env.DB.prepare(
		`SELECT s.created_at, s.expires_at, s.last_seen_at, u.id AS user_id,
			u.email, u.email_verified, u.display_name, u.avatar_url
		FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.id = ?`,
	)
		.bind(id)
		.first<SessionRow>();
	if (!row) return null;
	const t = now();
	if (row.expires_at < t) {
		// 期限切れはここで掃除する
		await deleteSession(env, id).run();
		return null;
	}
	// 5 分以上経っていれば last_seen_at を更新（書き込み頻度の節約）。
	if (!row.last_seen_at || t - row.last_seen_at > 5 * 60 * 1000) {
		// 記録のために、画面を待たせない。
		waitUntil(
			env.DB.prepare("UPDATE sessions SET last_seen_at = ? WHERE id = ?")
				.bind(t, id)
				.run(),
		);
	}
	return {
		id: row.user_id,
		email: row.email,
		emailVerified: row.email_verified === 1,
		displayName: row.display_name,
		avatarUrl: row.avatar_url || null,
		authenticatedAt: row.created_at,
	};
}

/** 現在のセッションの sha256 ID（自セッションを判別したいときに使う）。 */
export async function currentSessionId(
	token: string | null,
): Promise<string | null> {
	if (!token) return null;
	return sessionIdOf(token);
}

/** セッションを失効させる（サインアウト）。 */
export async function destroySession(
	env: Env,
	token: string | null,
): Promise<void> {
	if (!token) return;
	await deleteSession(env, await sessionIdOf(token)).run();
}

const deleteSession = (env: Env, id: string) =>
	env.DB.prepare("DELETE FROM sessions WHERE id = ?").bind(id);
