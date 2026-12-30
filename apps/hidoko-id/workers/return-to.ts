import type { Env } from "./types";

/**
 * `?return_to` の URL がファーストパーティ allowlist と一致するかを最終判定する。
 * UI 側の `lib/return-to.ts` は表示用の軽量チェックで、これがサーバー側の決定的な版。
 */
export function isAllowedReturnTo(env: Env, returnTo: string | null): boolean {
	if (!returnTo) return false;
	const allowed = parseAllowedOrigins(env.FIRST_PARTY_ORIGINS);
	let url: URL;
	try {
		url = new URL(returnTo);
	} catch {
		return false;
	}
	if (url.protocol !== "https:" && url.protocol !== "http:") return false;
	const candidate = `${url.protocol}//${url.host}`;
	return allowed.includes(candidate);
}

function parseAllowedOrigins(raw: string): string[] {
	return raw
		.split(",")
		.map((s) => s.trim())
		.filter((s) => s.length > 0)
		.map((s) => {
			try {
				const u = new URL(s);
				return `${u.protocol}//${u.host}`;
			} catch {
				return "";
			}
		})
		.filter((s) => s.length > 0);
}

/**
 * サインイン後の遷移先を決める。このサイト内のパスはそのまま、許可済みアプリの URL は
 * /oauth/return を挟んで返す。それ以外は捨ててトップへ送る。
 */
export function resolveRedirect(env: Env, returnTo: unknown): string {
	if (typeof returnTo !== "string" || !returnTo) return "/";
	if (returnTo.startsWith("/")) {
		// "//evil.example" や "/\\evil.example" は別オリジンとして解釈されるので弾ける。
		const base = "https://self.invalid";
		try {
			const url = new URL(returnTo, base);
			return url.origin === base ? `${url.pathname}${url.search}` : "/";
		} catch {
			return "/";
		}
	}
	if (!isAllowedReturnTo(env, returnTo)) return "/";
	return `/oauth/return?${new URLSearchParams({ next: returnTo })}`;
}
