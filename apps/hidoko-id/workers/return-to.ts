import { readHostCookie, serializeHostCookie } from "./cookies";
import type { Env } from "./types";

const COOKIE = "hidoko_return_to";
const COOKIE_SECONDS = 60 * 60;
/** cookie は 4,096 バイトまで。長すぎる行き先は覚えない */
const COOKIE_MAX = 3500;

/**
 * 行き先を、始めたブラウザに覚えさせる `Set-Cookie`。新規登録やパスワードの再設定は、
 * メールのリンクから別のタブで続くので、URL だけでは行き先が途切れる。メールのリンクには、
 * 他人が選んだ行き先を載せられないように付けない。
 */
export function rememberReturnTo(request: Request, path: string): string {
	const value = encodeURIComponent(path);
	return value.length > COOKIE_MAX
		? forgetReturnTo(request)
		: serializeHostCookie(request, COOKIE, value, COOKIE_SECONDS);
}

export const forgetReturnTo = (request: Request): string =>
	serializeHostCookie(request, COOKIE, "", 0);

export function rememberedReturnTo(request: Request): string | null {
	try {
		return decodeURIComponent(readHostCookie(request, COOKIE) ?? "") || null;
	} catch {
		return null;
	}
}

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
 * サインイン後の遷移先を決める。このサイト内のパスと、許可済みアプリの URL だけを通す。
 * それ以外は捨ててトップへ送る。
 */
export function resolveRedirect(env: Env, returnTo: unknown): string {
	if (typeof returnTo !== "string" || !returnTo) return "/";
	if (returnTo.startsWith("/")) {
		// "//evil.example" や "/\\evil.example" は別オリジンとして解釈されるので弾ける。
		const base = "https://self.invalid";
		try {
			const url = new URL(returnTo, base);
			const path = `${url.pathname}${url.search}`;
			// "/.//evil.example" は "//evil.example" になり、ブラウザが別オリジンとして読む。
			return url.origin === base && !path.startsWith("//") ? path : "/";
		} catch {
			return "/";
		}
	}
	return isAllowedReturnTo(env, returnTo) ? returnTo : "/";
}
