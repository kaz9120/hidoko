// Google OIDC のサインイン／サインアップ（#202）。
// 認可コードフロー（confidential client）。
//
// /oauth/start/google → state + nonce を発行し Google の認可エンドポイントへ
// 302。state / nonce / return_to は oauth_state に 10 分保管。
// /oauth/callback/google → state を消費しトークン交換、id_token のクレームから
// (sub, email, email_verified) を取り出して、identities ↔ users を紐付け、
// セッションを発行して return_to へ戻す。
//
// id_token の RS256 署名は明示検証しない：Google の token エンドポイントへの
// POST は HTTPS（TLS）で行うため、Google のドメインを信頼することで送信元の
// 認証は担保される。OAuth 2.1 / OIDC Core でも、認可コードフロー（confidential
// client）の場合は signature 検証は任意（§3.1.3.5）。

import { audit } from "../audit";
import { importGooglePicture } from "../avatar";
import { readHostCookie, serializeHostCookie } from "../cookies";
import { EXTERNAL_ONLY_PASSWORD_HASH } from "../password";
import { allowClient } from "../rate-limit";
import {
	forgetReturnTo,
	rememberedReturnTo,
	resolveRedirect,
} from "../return-to";
import { baseUrlOf } from "../routes/helpers";
import { createSession } from "../session";
import { base64UrlSha256, newId, now, randomToken } from "../tokens";
import type { Env } from "../types";

const GOOGLE_AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";
// OIDC で MUST な iss クレームの想定値。Google は両方の表記を返しうる。
const GOOGLE_ID_TOKEN_ISSUERS = [
	"https://accounts.google.com",
	"accounts.google.com",
];
const STATE_TTL_MS = 10 * 60 * 1000;
const TOKEN_FETCH_TIMEOUT_MS = 10_000;
// exp 比較のクロックスキュー許容。トークン発行から callback 到着までの差を吸収。
const ID_TOKEN_EXP_SKEW_SEC = 5;

// 認可を始めたブラウザに、state と PKCE の code_verifier を持たせる cookie。
// state が DB にあるだけでは、攻撃者が途中まで進めた戻り URL を他人に開かせて、
// 攻撃者のアカウントでサインインさせられる。
const STATE_COOKIE = "hidoko_oauth";

interface IdTokenClaims {
	iss?: string;
	aud?: string | string[];
	exp?: number;
	sub?: string;
	email?: string;
	email_verified?: boolean;
	nonce?: string;
	picture?: string;
	hd?: string;
}

export async function handleGoogleStart(
	request: Request,
	env: Env,
): Promise<Response> {
	// CLIENT_SECRET も start で見ておく。片方だけ設定で進めるとユーザーは Google 同意
	// 画面まで進んでから callback で失敗する。早めに止めた方が UX が良い。
	if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) {
		return redirectToSignin(request, "oidc_not_configured");
	}

	if (!(await allowClient(env, request))) {
		return redirectToSignin(request, "rate_limited");
	}

	const url = new URL(request.url);
	const returnTo = url.searchParams.get("return_to");

	const state = randomToken();
	const nonce = randomToken();
	const codeVerifier = randomToken();
	const t = now();

	await env.DB.prepare(
		"INSERT INTO oauth_state (state, provider, nonce, return_to, created_at, expires_at) VALUES (?, 'google', ?, ?, ?, ?)",
	)
		.bind(state, nonce, returnTo, t, t + STATE_TTL_MS)
		.run();

	const redirectUri = `${baseUrlOf(env, request)}/oauth/callback/google`;

	const params = new URLSearchParams({
		response_type: "code",
		client_id: env.GOOGLE_CLIENT_ID,
		redirect_uri: redirectUri,
		scope: "openid email profile",
		state,
		nonce,
		code_challenge: await base64UrlSha256(codeVerifier),
		code_challenge_method: "S256",
		access_type: "online",
		prompt: "select_account",
	});

	return new Response(null, {
		status: 302,
		headers: {
			Location: `${GOOGLE_AUTH_URL}?${params}`,
			"Set-Cookie": serializeHostCookie(
				request,
				STATE_COOKIE,
				`${state}.${codeVerifier}`,
				STATE_TTL_MS / 1000,
			),
		},
	});
}

export async function handleGoogleCallback(
	request: Request,
	env: Env,
	ctx: ExecutionContext,
): Promise<Response> {
	const url = new URL(request.url);
	const code = url.searchParams.get("code");
	const state = url.searchParams.get("state");
	const errorParam = url.searchParams.get("error");

	if (errorParam) {
		return redirectToSignin(request, `oauth_${errorParam}`);
	}

	if (!code || !state) {
		return redirectToSignin(request, "missing_params");
	}

	if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) {
		return redirectToSignin(request, "oidc_not_configured");
	}

	const [cookieState, codeVerifier] = (
		readHostCookie(request, STATE_COOKIE) ?? ""
	).split(".");
	if (cookieState !== state || !codeVerifier) {
		return redirectToSignin(request, "state_expired");
	}

	// state を 1 回だけ確保（UPDATE ... RETURNING で TOCTOU 回避）。
	// 既に消費済み・期限切れ・存在しない state はここで弾く。
	const t = now();
	const claimed = await env.DB.prepare(
		"DELETE FROM oauth_state WHERE state = ? AND provider = 'google' AND expires_at >= ? RETURNING nonce, return_to",
	)
		.bind(state, t)
		.first<{ nonce: string; return_to: string | null }>();

	if (!claimed) {
		return redirectToSignin(request, "state_expired");
	}

	// 認可コードを id_token / access_token に交換。
	const redirectUri = `${baseUrlOf(env, request)}/oauth/callback/google`;

	// AbortSignal.timeout で、ネットワーク停滞時に永遠にぶら下がらないように。
	// Cloudflare Workers の fetch は標準の AbortSignal をサポート。
	let tokenRes: Response;
	try {
		tokenRes = await fetch(GOOGLE_TOKEN_URL, {
			method: "POST",
			headers: { "Content-Type": "application/x-www-form-urlencoded" },
			body: new URLSearchParams({
				code,
				client_id: env.GOOGLE_CLIENT_ID,
				client_secret: env.GOOGLE_CLIENT_SECRET,
				redirect_uri: redirectUri,
				grant_type: "authorization_code",
				code_verifier: codeVerifier,
			}),
			signal: AbortSignal.timeout(TOKEN_FETCH_TIMEOUT_MS),
		});
	} catch (err) {
		console.error("[hidoko-id] google token exchange fetch failed", err);
		return redirectToSignin(request, "token_exchange_failed");
	}

	if (!tokenRes.ok) {
		console.error(
			"[hidoko-id] google token exchange failed",
			tokenRes.status,
			await tokenRes.text().catch(() => "(read failed)"),
		);
		return redirectToSignin(request, "token_exchange_failed");
	}

	const tokenJson = (await tokenRes.json().catch(() => null)) as {
		id_token?: string;
	} | null;
	if (!tokenJson?.id_token) {
		return redirectToSignin(request, "missing_id_token");
	}

	const claims = parseJwtClaims(tokenJson.id_token);
	if (!claims?.sub || !claims.email) {
		return redirectToSignin(request, "invalid_id_token");
	}

	// OIDC Core 1.0 §3.1.3.7 で MUST。iss/aud/exp の論理検証は署名検証とは独立した
	// 必須チェック（TLS で署名検証を代替しても、これらの代替にはならない）。
	if (!claims.iss || !GOOGLE_ID_TOKEN_ISSUERS.includes(claims.iss)) {
		return redirectToSignin(request, "invalid_issuer");
	}
	const audList = Array.isArray(claims.aud)
		? claims.aud
		: claims.aud
			? [claims.aud]
			: [];
	if (!audList.includes(env.GOOGLE_CLIENT_ID)) {
		return redirectToSignin(request, "invalid_audience");
	}
	const nowSec = Math.floor(Date.now() / 1000);
	if (
		typeof claims.exp !== "number" ||
		claims.exp + ID_TOKEN_EXP_SKEW_SEC < nowSec
	) {
		return redirectToSignin(request, "id_token_expired");
	}

	if (claims.nonce !== claimed.nonce) {
		return redirectToSignin(request, "nonce_mismatch");
	}

	const email = claims.email.toLowerCase();
	const emailVerified = claims.email_verified === true;
	const providerUserId = claims.sub;

	// 既に provider_user_id で紐付け済みなら、そのユーザーをそのまま使う（過去に確立
	// 済みの結びつき）。新規発行や email ベースの linking は emailVerified を必須に。
	const linked = await env.DB.prepare(
		"SELECT user_id FROM identities WHERE provider = 'google' AND provider_user_id = ?",
	)
		.bind(providerUserId)
		.first<{ user_id: string }>();

	let userId: string;
	if (linked) {
		userId = linked.user_id;
		await env.DB.prepare(
			"UPDATE identities SET email = ? WHERE provider = 'google' AND provider_user_id = ?",
		)
			.bind(email, providerUserId)
			.run();
	} else {
		if (!emailVerified) {
			// Google 側で email 所有を確認していないと、未検証メールで既存ユーザーに
			// 紐付けるアカウント乗っ取り経路ができる。新規作成も含めて拒否する。
			return redirectToSignin(request, "email_not_verified");
		}
		const created = await createOrLinkByEmail(env, {
			email,
			providerUserId,
			// Google 自身がメールの持ち主を保証できるのは、gmail.com と Workspace だけ。
			// それ以外は昔の持ち主の Google アカウントかもしれない。
			isAuthoritative: email.endsWith("@gmail.com") || Boolean(claims.hd),
		});
		if (!created) {
			audit("google_link_refused");
			return redirectToSignin(request, "link_requires_password");
		}
		userId = created;
	}

	if (claims.picture) {
		ctx.waitUntil(
			importGooglePicture(
				env,
				baseUrlOf(env, request),
				userId,
				claims.picture,
			).catch((err) =>
				console.error("[hidoko-id] google picture import failed", err),
			),
		);
	}

	const { cookie } = await createSession(env, userId, request);

	audit("signin_succeeded", { userId, method: "google" });

	const headers = new Headers({
		Location: resolveRedirect(
			env,
			claimed.return_to || rememberedReturnTo(request),
		),
	});
	headers.append("Set-Cookie", cookie);
	headers.append(
		"Set-Cookie",
		serializeHostCookie(request, STATE_COOKIE, "", 0),
	);
	headers.append("Set-Cookie", forgetReturnTo(request));
	return new Response(null, { status: 302, headers });
}

/**
 * email を起点に既存ユーザーへ identity を紐付ける、なければ新規作成する。
 * 呼び出し側で Google の email_verified を確かめてから入ってくる前提。紐付けを断る
 * ときは null を返す。
 */
async function createOrLinkByEmail(
	env: Env,
	args: { email: string; providerUserId: string; isAuthoritative: boolean },
): Promise<string | null> {
	const t = now();
	const existing = await env.DB.prepare(
		"SELECT id, email_verified FROM users WHERE email = ?",
	)
		.bind(args.email)
		.first<{ id: string; email_verified: number }>();
	const linkIdentity = (userId: string) =>
		env.DB.prepare(
			"INSERT INTO identities (id, user_id, provider, provider_user_id, email, created_at) VALUES (?, ?, 'google', ?, ?, ?)",
		).bind(newId(), userId, args.providerUserId, args.email, t);

	if (!existing) {
		const userId = newId();
		await env.DB.batch([
			env.DB.prepare(
				"INSERT INTO users (id, email, email_verified, password_hash, created_at, updated_at) VALUES (?, ?, 1, ?, ?, ?)",
			).bind(userId, args.email, EXTERNAL_ONLY_PASSWORD_HASH, t, t),
			linkIdentity(userId),
		]);
		return userId;
	}

	if (existing.email_verified === 1) {
		if (!args.isAuthoritative) return null;
		await linkIdentity(existing.id).run();
	} else {
		// 未確認のアカウントは、他人がこのメールアドレスで先に作ったものかもしれない。
		// 設定済みのパスワードを引き継ぐと、その人もサインインできてしまうので捨てる。
		await env.DB.batch([
			env.DB.prepare(
				"UPDATE users SET email_verified = 1, password_hash = ?, updated_at = ? WHERE id = ?",
			).bind(EXTERNAL_ONLY_PASSWORD_HASH, t, existing.id),
			env.DB.prepare("DELETE FROM sessions WHERE user_id = ?").bind(
				existing.id,
			),
			env.DB.prepare(
				"DELETE FROM email_verification_tokens WHERE user_id = ?",
			).bind(existing.id),
			env.DB.prepare(
				"DELETE FROM password_reset_tokens WHERE user_id = ?",
			).bind(existing.id),
			linkIdentity(existing.id),
		]);
	}
	audit("google_linked", { userId: existing.id });
	return existing.id;
}

/**
 * JWT の payload セグメントだけを base64url decode して JSON にする。
 * 署名検証は呼び出し側の責任（このフローでは TLS で代替している）。
 */
function parseJwtClaims(jwt: string): IdTokenClaims | null {
	try {
		const parts = jwt.split(".");
		if (parts.length !== 3) return null;
		const payload = parts[1] ?? "";
		const b64 = payload.replace(/-/g, "+").replace(/_/g, "/");
		const padded = b64 + "===".slice((b64.length + 3) % 4);
		const json = atob(padded);
		// atob は ASCII バイト列を返すので、UTF-8 文字（日本語名等）は decode が必要。
		const bytes = new Uint8Array(json.length);
		for (let i = 0; i < json.length; i++) bytes[i] = json.charCodeAt(i);
		const text = new TextDecoder().decode(bytes);
		return JSON.parse(text);
	} catch {
		return null;
	}
}

function redirectToSignin(request: Request, errorCode: string): Response {
	const url = new URL("/signin", request.url);
	url.searchParams.set("oauth_error", errorCode);
	return Response.redirect(url.href, 302);
}
