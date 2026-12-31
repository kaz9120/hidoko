import { audit } from "../audit";
import {
	DUMMY_PASSWORD_HASH,
	hashPassword,
	needsRehash,
	verifyPassword,
} from "../password";
import { allowAccount, allowClient, tooManyRequests } from "../rate-limit";
import { resolveRedirect } from "../return-to";
import { createSession } from "../session";
import { now } from "../tokens";
import { rejectBot } from "../turnstile";
import type { Env } from "../types";
import { jsonError, jsonOk, readJson, str } from "./helpers";

interface SigninBody {
	email: string;
	password: string;
	returnTo: string;
	turnstileToken: string;
}

export async function handleSignin(
	request: Request,
	env: Env,
): Promise<Response> {
	const body = await readJson<SigninBody>(request);
	if (!body) return jsonError(400, "リクエストボディが不正", "bad_json");

	const email = str(body.email).trim().toLowerCase();
	const password = str(body.password);
	if (!email || !password) {
		return jsonError(400, "メールとパスワードが必要", "missing_fields");
	}
	if (!(await allowClient(env, request)) || !(await allowAccount(env, email))) {
		return tooManyRequests();
	}
	const bot = await rejectBot(env, request, body.turnstileToken);
	if (bot) return bot;

	const user = await env.DB.prepare(
		"SELECT id, email, email_verified, password_hash FROM users WHERE email = ?",
	)
		.bind(email)
		.first<{
			id: string;
			email: string;
			email_verified: number;
			password_hash: string;
		}>();

	// メール／パスワードどちらが違ったかは漏らさない（design のエラー文言とも一致）。
	if (!user) {
		// タイミング攻撃緩和：ハッシュ計算を 1 回走らせて応答時間を揃える。
		await verifyPassword(password, DUMMY_PASSWORD_HASH);
		audit("signin_failed", { reason: "unknown_user" });
		return jsonError(
			401,
			"メールまたはパスワードが違う",
			"invalid_credentials",
		);
	}

	const ok = await verifyPassword(password, user.password_hash);
	if (!ok) {
		audit("signin_failed", { reason: "wrong_password", userId: user.id });
		return jsonError(
			401,
			"メールまたはパスワードが違う",
			"invalid_credentials",
		);
	}

	// 旧形式（pbkdf2）や弱いパラメータの scrypt は、認証成功時に現行アルゴリズムへ
	// 透過マイグレーションする。失敗してもサインインは続行する（次回もう一度試す）。
	if (needsRehash(user.password_hash)) {
		try {
			const newHash = await hashPassword(password);
			await env.DB.prepare(
				"UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?",
			)
				.bind(newHash, now(), user.id)
				.run();
		} catch (err) {
			console.error("[hidoko-id] password rehash failed", err);
		}
	}

	if (user.email_verified !== 1) {
		// 未確認なら verify-email へ。今のところセッションは発行しない（メール確認まで）。
		const params = new URLSearchParams({ email: user.email });
		return jsonOk(
			{
				redirectTo: `/verify-email?${params.toString()}`,
			},
			{},
		);
	}

	const { cookie } = await createSession(env, user.id, request);

	audit("signin_succeeded", { userId: user.id, method: "password" });

	return jsonOk(
		{ redirectTo: resolveRedirect(env, body.returnTo) },
		{ headers: { "Set-Cookie": cookie } },
	);
}
