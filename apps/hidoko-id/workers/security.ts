// 全リクエストに共通の防御。CSRF の検査と、レスポンスのセキュリティヘッダ。

import { AVATAR_PATH } from "./avatar";
import { TURNSTILE_ORIGIN, turnstileSiteKey } from "./turnstile";
import type { Env } from "./types";

/**
 * 状態を変えるリクエストが、このサイト自身の画面から送られたものかを確かめる。
 * y-kaz.com の他のサブドメインは same-site なので SameSite cookie では防げない。
 * 同一オリジンだけを通す。
 */
export function isSameOriginRequest(request: Request, env: Env): boolean {
	// ブラウザが付けるヘッダで、ページの JavaScript からは変えられない。
	const site = request.headers.get("sec-fetch-site");
	if (site) return site === "same-origin";
	const origin = request.headers.get("origin");
	if (!origin) return false;
	const own = new URL(env.PUBLIC_BASE_URL || request.url).origin;
	return origin === own;
}

function contentSecurityPolicy(nonce: string, env: Env): string {
	const turnstile = turnstileSiteKey(env) ? ` ${TURNSTILE_ORIGIN}` : "";
	return [
		"default-src 'self'",
		`script-src 'self' 'nonce-${nonce}'${turnstile}`,
		`frame-src 'self'${turnstile}`,
		// React の style 属性と Toaster が差し込む <style> のために必要。
		"style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
		"font-src 'self' https://fonts.gstatic.com",
		"img-src 'self' data:",
		"connect-src 'self'",
		"object-src 'none'",
		"base-uri 'none'",
		"form-action 'self'",
		"frame-ancestors 'none'",
	].join("; ");
}

/** セキュリティヘッダを付ける。HTML には nonce 付きの CSP も付ける。 */
export function secureResponse(
	request: Request,
	env: Env,
	res: Response,
): Response {
	const headers = new Headers(res.headers);
	headers.set("X-Content-Type-Options", "nosniff");
	headers.set("X-Frame-Options", "DENY");
	// メール内リンクのトークンが URL に載るので、外部には Referer を送らない。
	headers.set("Referrer-Policy", "same-origin");
	headers.set("Cross-Origin-Opener-Policy", "same-origin");
	headers.set("Cross-Origin-Resource-Policy", "same-origin");
	headers.set(
		"Permissions-Policy",
		"camera=(), geolocation=(), microphone=(), payment=(), usb=()",
	);
	if (new URL(request.url).protocol === "https:") {
		headers.set("Strict-Transport-Security", "max-age=31536000");
	}

	const type = headers.get("content-type") ?? "";
	const isHtml = type.startsWith("text/html");
	const { pathname } = new URL(request.url);
	if (pathname.startsWith(AVATAR_PATH) && res.status === 200) {
		// 差し替えると URL も変わる。消したあとに長く残らないよう、1 日にとどめる。
		headers.set("Cache-Control", "public, max-age=86400");
		headers.set("Cross-Origin-Resource-Policy", "cross-origin");
		headers.set("Content-Security-Policy", "default-src 'none'; sandbox");
	} else if (isHtml || !pathname.startsWith("/assets/")) {
		headers.set("Cache-Control", "no-store");
	} else if (res.status === 200 || res.status === 304) {
		// 中身が変わるとファイル名も変わるので、開くたびに確かめ直させない。304 にも付けないと、
		// 前の短い期限で持っているブラウザが、毎回確かめ続ける。
		headers.set("Cache-Control", "public, max-age=31536000, immutable");
	}

	const init = { status: res.status, statusText: res.statusText, headers };
	if (!isHtml) return new Response(res.body, init);

	const nonce = btoa(
		String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16))),
	);
	headers.set("Content-Security-Policy", contentSecurityPolicy(nonce, env));
	// no-transform で、Cloudflare の計測タグの自動挿入を止める。メール内リンクの
	// トークンが載った URL を、計測に送らせない。
	headers.set("Cache-Control", "no-store, no-transform");
	headers.delete("ETag");
	headers.delete("Last-Modified");
	return new HTMLRewriter()
		.on("script", {
			element(el) {
				el.setAttribute("nonce", nonce);
			},
		})
		.transform(new Response(res.body, init));
}
