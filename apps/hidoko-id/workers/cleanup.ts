import { now } from "./tokens";
import type { Env } from "./types";

/** 期限切れのセッションとトークンを消す。Cron Trigger から 1 日 1 回呼ぶ。 */
export async function purgeExpired(env: Env): Promise<void> {
	const t = now();
	await env.DB.batch(
		[
			"sessions",
			"email_verification_tokens",
			"password_reset_tokens",
			"email_change_tokens",
			"oauth_state",
			"webauthn_challenges",
		].map((table) =>
			env.DB.prepare(`DELETE FROM ${table} WHERE expires_at < ?`).bind(t),
		),
	);
}
