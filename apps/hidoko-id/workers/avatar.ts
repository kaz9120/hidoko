// アバター画像の保存と配信。画面は 256px の正方形に縮めた JPEG を送ってくる。

import { allowClient, tooManyRequests } from "./rate-limit";
import { requireUser } from "./routes/account";
import { baseUrlOf, jsonError, jsonOk } from "./routes/helpers";
import { now, randomToken } from "./tokens";
import type { Env } from "./types";

export const AVATAR_PATH = "/avatars/";
const MAX_BYTES = 200 * 1024;
const FETCH_TIMEOUT_MS = 5_000;

/**
 * 中身の先頭から画像の種類を決める。送り手の名乗る種類は信じない。SVG は script を
 * 含められるので受け付けない。
 */
function imageType(bytes: Uint8Array): string | null {
	const head = String.fromCharCode(...bytes.subarray(0, 12));
	if (head.startsWith("\xff\xd8\xff")) return "image/jpeg";
	if (head.startsWith("\x89PNG\r\n\x1a\n")) return "image/png";
	if (head.startsWith("RIFF") && head.endsWith("WEBP")) return "image/webp";
	return null;
}

/** 上限までしか読まない。超えたら null。 */
async function readLimited(
	body: ReadableStream<Uint8Array> | null,
): Promise<Uint8Array | null> {
	if (!body) return null;
	const chunks: Uint8Array[] = [];
	let size = 0;
	for await (const chunk of body) {
		size += chunk.length;
		if (size > MAX_BYTES) return null;
		chunks.push(chunk);
	}
	const bytes = new Uint8Array(size);
	let at = 0;
	for (const chunk of chunks) {
		bytes.set(chunk, at);
		at += chunk.length;
	}
	return bytes;
}

/** `onlyIfUnset` なら、まだ何も設定していない人にだけ保存する。 */
async function save(
	env: Env,
	baseUrl: string,
	userId: string,
	image: { type: string; bytes: Uint8Array },
	onlyIfUnset = false,
): Promise<string> {
	const id = randomToken();
	const url = `${baseUrl}${AVATAR_PATH}${id}`;
	const t = now();
	const guard = onlyIfUnset ? " AND avatar_url IS NULL" : "";
	await env.DB.batch([
		env.DB.prepare(
			`INSERT OR REPLACE INTO avatars (id, user_id, type, data, created_at) SELECT ?, id, ?, ?, ? FROM users WHERE id = ?${guard}`,
		).bind(id, image.type, image.bytes.buffer, t, userId),
		env.DB.prepare(
			`UPDATE users SET avatar_url = ?, updated_at = ? WHERE id = ?${guard}`,
		).bind(url, t, userId),
	]);
	return url;
}

/** PUT /api/account/avatar — ボディが画像そのもの。 */
export async function handlePutAvatar(
	request: Request,
	env: Env,
): Promise<Response> {
	const guard = await requireUser(request, env);
	if (guard instanceof Response) return guard;
	if (!(await allowClient(env, request))) return tooManyRequests();
	const bytes = await readLimited(request.body);
	const type = bytes && imageType(bytes);
	if (!bytes || !type) return jsonError(400, "invalid_avatar");
	const avatarUrl = await save(env, baseUrlOf(env, request), guard.user.id, {
		type,
		bytes,
	});
	return jsonOk({ avatarUrl });
}

/** DELETE /api/account/avatar */
export async function handleDeleteAvatar(
	request: Request,
	env: Env,
): Promise<Response> {
	const guard = await requireUser(request, env);
	if (guard instanceof Response) return guard;
	await env.DB.batch([
		env.DB.prepare("DELETE FROM avatars WHERE user_id = ?").bind(guard.user.id),
		env.DB.prepare(
			"UPDATE users SET avatar_url = '', updated_at = ? WHERE id = ?",
		).bind(now(), guard.user.id),
	]);
	return jsonOk({});
}

/** GET /avatars/:id — 各アプリの画面にも出すので、誰でも読める。URL は推測できない。 */
export async function handleGetAvatar(env: Env, id: string): Promise<Response> {
	const row = await env.DB.prepare(
		"SELECT type, data FROM avatars WHERE id = ?",
	)
		.bind(id)
		.first<{ type: string; data: number[] }>();
	if (!row) return new Response(null, { status: 404 });
	return new Response(new Uint8Array(row.data), {
		headers: { "Content-Type": row.type },
	});
}

/**
 * Google のアカウントの画像を取り込む。まだ何も設定していない人だけが対象で、
 * 自分で選んだ人と、消した人の画像は変えない。
 */
export async function importGooglePicture(
	env: Env,
	baseUrl: string,
	userId: string,
	picture: string,
): Promise<void> {
	const user = await env.DB.prepare(
		"SELECT 1 FROM users WHERE id = ? AND avatar_url IS NULL",
	)
		.bind(userId)
		.first();
	if (!user) return;
	const url = new URL(picture);
	// 取りに行く先を Google の画像の配信元に限る。
	if (
		url.protocol !== "https:" ||
		!url.hostname.endsWith(".googleusercontent.com")
	) {
		return;
	}
	const res = await fetch(url.href.replace(/=s\d+-c$/, "=s256-c"), {
		redirect: "manual",
		signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
	});
	if (!res.ok) return;
	const bytes = await readLimited(res.body);
	const type = bytes && imageType(bytes);
	if (bytes && type) await save(env, baseUrl, userId, { type, bytes }, true);
}
