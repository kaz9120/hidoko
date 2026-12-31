import { audit } from "../audit";
import { sendPasswordResetEmail } from "../email";
import { revokeAllGrants } from "../oauth/server";
import { hashPassword, isAcceptablePassword } from "../password";
import { allowClient, allowMail, tooManyRequests } from "../rate-limit";
import { now, randomToken, sha256Hex } from "../tokens";
import { rejectBot } from "../turnstile";
import type { Env } from "../types";
import {
	baseUrlOf,
	inBackground,
	jsonError,
	jsonOk,
	parseEmail,
	readJson,
	str,
} from "./helpers";

const RESET_TTL_MS = 60 * 60 * 1000;

interface EmailBody {
	email: string;
	turnstileToken: string;
}

interface ConfirmBody {
	token: string;
	password: string;
}

/**
 * POST /api/reset/request
 * メールに再設定リンクを送る。enumeration 防止のため、ユーザーが存在しても
 * しなくても同じレスポンスを返す（dev fallback の `devResetUrl` のみ差が出る）。
 */
export async function handleResetRequest(
	request: Request,
	env: Env,
	ctx: ExecutionContext,
): Promise<Response> {
	const body = await readJson<EmailBody>(request);
	const email = parseEmail(body?.email);
	if (!email) {
		return jsonError(400, "メールアドレスの形式が正しくない", "invalid_email");
	}
	if (!(await allowClient(env, request))) return tooManyRequests();
	const bot = await rejectBot(env, request, body?.turnstileToken);
	if (bot) return bot;

	// アカウントの有無で応答時間が変わらないよう、探すところから裏で行う。
	const baseUrl = baseUrlOf(env, request);
	const devResetUrl = await inBackground(
		env,
		ctx,
		"password reset",
		async () => {
			if (!(await allowMail(env, email))) return undefined;
			const user = await env.DB.prepare("SELECT id FROM users WHERE email = ?")
				.bind(email)
				.first<{ id: string }>();
			if (!user) return undefined;

			const token = randomToken();
			const t = now();
			// 有効なリンクは常に最新の 1 本だけにする。
			await env.DB.batch([
				env.DB.prepare(
					"DELETE FROM password_reset_tokens WHERE user_id = ? AND used_at IS NULL",
				).bind(user.id),
				env.DB.prepare(
					"INSERT INTO password_reset_tokens (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)",
				).bind(await sha256Hex(token), user.id, t, t + RESET_TTL_MS),
			]);
			const sent = await sendPasswordResetEmail(env, {
				to: email,
				resetUrl: `${baseUrl}/reset/new?token=${encodeURIComponent(token)}`,
			});
			return sent.devUrl;
		},
	);

	return jsonOk({ email, ...(devResetUrl ? { devResetUrl } : {}) });
}

/**
 * POST /api/reset/confirm
 * メール内リンクから渡されたトークンと新パスワードでパスワードを更新する。
 * 成功すると、念のためそのユーザーの既存セッション、パスキー、つないだアプリを全部切る。
 */
export async function handleResetConfirm(
	request: Request,
	env: Env,
): Promise<Response> {
	const body = await readJson<ConfirmBody>(request);
	if (!body) return jsonError(400, "リクエストボディが不正", "bad_json");

	const token = str(body.token);
	const password = str(body.password);
	if (!token) {
		return jsonError(400, "再設定トークンが必要", "missing_token");
	}
	if (!isAcceptablePassword(password)) {
		return jsonError(
			400,
			"パスワードは英数字を含む 12 文字以上が必要",
			"invalid_password",
		);
	}

	if (!(await allowClient(env, request))) return tooManyRequests();

	const tokenHash = await sha256Hex(token);
	// 新パスワードのハッシュ化はトークン消費の前に走らせる。CPU 時間は scrypt が
	// 一番重いので、無効トークンならハッシュ化分は無駄になるが、TOCTOU 回避を
	// 優先する。
	const passwordHash = await hashPassword(password);
	const t = now();

	// トークン消費を 1 つの原子的 UPDATE にして TOCTOU を防ぐ。
	// 同時リクエストが 2 本来ても、用件を満たすのは 1 本だけ。
	const claimed = await env.DB.prepare(
		"UPDATE password_reset_tokens SET used_at = ? WHERE token_hash = ? AND used_at IS NULL AND expires_at >= ? RETURNING user_id",
	)
		.bind(t, tokenHash, t)
		.first<{ user_id: string }>();

	if (!claimed) {
		return jsonError(
			410,
			"このリンクは使えない。最初からやり直す",
			"token_expired",
		);
	}

	// 確保したトークンの user に対してパスワード更新と既存セッションの全削除。
	// リンクは本人の受信箱にしか届かないので、メールの確認も済んだことにする。
	await env.DB.batch([
		env.DB.prepare(
			"UPDATE users SET password_hash = ?, email_verified = 1, updated_at = ? WHERE id = ?",
		).bind(passwordHash, t, claimed.user_id),
		env.DB.prepare("DELETE FROM sessions WHERE user_id = ?").bind(
			claimed.user_id,
		),
		// 乗っ取った人が足したパスキーが、入り口として残らないようにする。
		env.DB.prepare("DELETE FROM passkeys WHERE user_id = ?").bind(
			claimed.user_id,
		),
	]);

	await revokeAllGrants(env, baseUrlOf(env, request), claimed.user_id);

	audit("password_reset", { userId: claimed.user_id });

	return jsonOk({});
}
