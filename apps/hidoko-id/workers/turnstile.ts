// Cloudflare Turnstile によるボット対策。パスワードの試行とメールの送信の前に確かめる。
// サイトキーとシークレットの両方を設定したときだけ働く。

import { audit } from "./audit";
import { jsonError } from "./routes/helpers";
import type { Env } from "./types";

export const TURNSTILE_ORIGIN = "https://challenges.cloudflare.com";
const VERIFY_URL = `${TURNSTILE_ORIGIN}/turnstile/v0/siteverify`;
const VERIFY_TIMEOUT_MS = 5000;
const MAX_TOKEN_CHARS = 2048;

/** 画面に渡すサイトキー。働かせないときは null。 */
export function turnstileSiteKey(env: Env): string | null {
	return (env.TURNSTILE_SECRET_KEY && env.TURNSTILE_SITE_KEY) || null;
}

/** 人の操作だと確かめられなければ、返すべきレスポンスを返す。 */
export async function rejectBot(
	env: Env,
	request: Request,
	token: unknown,
): Promise<Response | null> {
	if (!turnstileSiteKey(env)) return null;
	let passed = false;
	if (typeof token === "string" && token && token.length <= MAX_TOKEN_CHARS) {
		try {
			const res = await fetch(VERIFY_URL, {
				method: "POST",
				body: new URLSearchParams({
					secret: env.TURNSTILE_SECRET_KEY,
					response: token,
					remoteip: request.headers.get("cf-connecting-ip") ?? "",
				}),
				signal: AbortSignal.timeout(VERIFY_TIMEOUT_MS),
			});
			if (res.status >= 500) throw new Error(`siteverify ${res.status}`);
			const result = (await res.json().catch(() => null)) as {
				success?: boolean;
			} | null;
			passed = result?.success === true;
		} catch (err) {
			// 確かめる仕組みが落ちてもサインインは止めない。回数制限は残る。
			console.error("[hidoko-id] turnstile verify failed", err);
			passed = true;
		}
	}
	if (passed) return null;
	audit("bot_blocked", { path: new URL(request.url).pathname });
	return jsonError(
		403,
		"人の操作か確認できなかった。画面を読み込み直してやり直す",
		"bot_check_failed",
	);
}
