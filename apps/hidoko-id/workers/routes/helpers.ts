// JSON レスポンスの共通ヘルパ。エラーの shape は SPA 側 `lib/auth-api.ts` の
// `ApiErrorBody` と一致させる。

import type { Locale } from "app-kit/copy";
import type { Env } from "../types";

interface JsonInit {
	headers?: HeadersInit;
}

export function jsonOk<T extends object>(
	body: T,
	init: JsonInit = {},
): Response {
	return new Response(JSON.stringify({ ok: true, ...body }), {
		status: 200,
		headers: mergeHeaders(
			{ "Content-Type": "application/json; charset=utf-8" },
			init.headers,
		),
	});
}

/** 画面に出す文は、SPA が `app/copy` の errors からコードで引く。 */
export function jsonError(
	status: number,
	code: string,
	init: JsonInit = {},
): Response {
	return new Response(JSON.stringify({ ok: false, code }), {
		status,
		headers: mergeHeaders(
			{ "Content-Type": "application/json; charset=utf-8" },
			init.headers,
		),
	});
}

const MAX_BODY_CHARS = 16 * 1024;

export async function readJson<T extends object>(
	request: Request,
): Promise<{ [K in keyof T]?: unknown } | null> {
	const mime = (request.headers.get("content-type") ?? "").split(";")[0];
	if (mime?.trim().toLowerCase() !== "application/json") return null;
	if (Number(request.headers.get("content-length") ?? 0) > MAX_BODY_CHARS) {
		return null;
	}
	try {
		const text = await request.text();
		if (text.length > MAX_BODY_CHARS) return null;
		const body: unknown = JSON.parse(text);
		if (typeof body !== "object" || body === null || Array.isArray(body)) {
			return null;
		}
		return body as { [K in keyof T]?: unknown };
	} catch {
		return null;
	}
}

/** ボディの値を文字列として読む。文字列でなければ空文字。 */
export function str(value: unknown): string {
	return typeof value === "string" ? value : "";
}

/** メールアドレスを正規化する。形が違えば null。 */
export function parseEmail(value: unknown): string | null {
	const email = str(value).trim().toLowerCase();
	if (email.length > 254) return null;
	return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : null;
}

/** メールなどを書く言語。画面は、表示中の言語を Accept-Language に入れて送ってくる。 */
export function localeOf(request: Request): Locale {
	return request.headers.get("accept-language")?.startsWith("ja") ? "ja" : "en";
}

/** メール内リンクなどに使う、このサイトのベース URL。 */
export function baseUrlOf(env: Env, request: Request): string {
	return env.PUBLIC_BASE_URL || new URL(request.url).origin;
}

/**
 * レスポンスを待たせずに処理する。処理にかかる時間からアカウントの有無を推測されない
 * ように、メール送信などはこれを通す。dev では確認 URL を画面に返したいので待つ。
 */
export async function inBackground<T>(
	env: Env,
	ctx: ExecutionContext,
	label: string,
	task: () => Promise<T>,
): Promise<T | undefined> {
	const run = task().catch((err) => {
		console.error(`[hidoko-id] ${label} failed`, err);
		return undefined;
	});
	if (env.EMAIL_DEV_LOG === "true") return run;
	ctx.waitUntil(run);
	return undefined;
}

function mergeHeaders(
	a: Record<string, string>,
	b: HeadersInit | undefined,
): HeadersInit {
	if (!b) return a;
	const h = new Headers(a);
	for (const [key, value] of new Headers(b)) {
		// cookie は 1 つずつ別の行で送る。
		if (key === "set-cookie") h.append(key, value);
		else h.set(key, value);
	}
	return h;
}
