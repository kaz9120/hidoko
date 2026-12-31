import { audit } from "../audit";
import { serializeHostCookie } from "../cookies";
import { sendAccountExistsEmail, sendVerificationEmail } from "../email";
import { hashPassword, isAcceptablePassword } from "../password";
import {
	allowAccount,
	allowClient,
	allowMail,
	tooManyRequests,
} from "../rate-limit";
import { newId, now, randomToken, sha256Hex } from "../tokens";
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
import { SIGNUP_COOKIE, signupBinding, VERIFY_TTL_MS } from "./verify";

interface SignupBody {
	email: string;
	password: string;
	termsAccepted: boolean;
	turnstileToken: string;
}

/**
 * POST /api/signup
 * 登録済みのメールアドレスでも画面には同じ応答を返し、本人の受信箱にだけ知らせる。
 *
 * 未確認のままのアカウントは、後から来たサインアップがパスワードごと上書きする。他人の
 * メールアドレスを先に押さえても本人の登録を妨げられないようにするため。上書きした側の
 * パスワードが勝手に有効にならないことは、/verify 側の照合で守る。
 */
export async function handleSignup(
	request: Request,
	env: Env,
	ctx: ExecutionContext,
): Promise<Response> {
	const body = await readJson<SignupBody>(request);
	if (!body) return jsonError(400, "リクエストボディが不正", "bad_json");

	const email = parseEmail(body.email);
	const password = str(body.password);
	if (!email) {
		return jsonError(400, "メールアドレスの形式が正しくない", "invalid_email");
	}
	if (!isAcceptablePassword(password)) {
		return jsonError(
			400,
			"パスワードは英数字を含む 12 文字以上が必要",
			"invalid_password",
		);
	}
	if (body.termsAccepted !== true) {
		return jsonError(400, "利用規約への同意が必要", "terms_required");
	}
	if (!(await allowClient(env, request)) || !(await allowAccount(env, email))) {
		return tooManyRequests();
	}
	const bot = await rejectBot(env, request, body.turnstileToken);
	if (bot) return bot;

	const passwordHash = await hashPassword(password);
	const verifyToken = randomToken();
	const tokenHash = await sha256Hex(verifyToken);
	const t = now();

	// パスワードの上書きと古いトークンの破棄を同じトランザクションで行う。分けると、
	// 古いリンクが新しいパスワードを有効にしてしまう隙間ができる。
	const [upserted] = await env.DB.batch<{ id: string }>([
		env.DB.prepare(
			`INSERT INTO users (id, email, email_verified, password_hash, created_at, updated_at)
			 VALUES (?, ?, 0, ?, ?, ?)
			 ON CONFLICT (email) DO UPDATE
			 SET password_hash = excluded.password_hash, updated_at = excluded.updated_at
			 WHERE users.email_verified = 0
			 RETURNING id`,
		).bind(newId(), email, passwordHash, t, t),
		env.DB.prepare(
			`DELETE FROM email_verification_tokens
			 WHERE user_id IN (SELECT id FROM users WHERE email = ? AND email_verified = 0)`,
		).bind(email),
		env.DB.prepare(
			`INSERT INTO email_verification_tokens (token_hash, user_id, created_at, expires_at)
			 SELECT ?, id, ?, ? FROM users WHERE email = ? AND email_verified = 0`,
		).bind(tokenHash, t, t + VERIFY_TTL_MS, email),
	]);
	const userId = upserted?.results[0]?.id;
	if (userId) audit("signup", { userId });

	const baseUrl = baseUrlOf(env, request);
	const devVerifyUrl = await inBackground(
		env,
		ctx,
		"signup email",
		async () => {
			if (!(await allowMail(env, email))) return undefined;
			if (!userId) {
				await sendAccountExistsEmail(env, {
					to: email,
					signinUrl: `${baseUrl}/signin`,
				});
				return undefined;
			}
			const sent = await sendVerificationEmail(env, {
				to: email,
				verifyUrl: `${baseUrl}/verify?token=${encodeURIComponent(verifyToken)}`,
			});
			return sent.devUrl;
		},
	);

	return jsonOk(
		{ email, ...(devVerifyUrl ? { devVerifyUrl } : {}) },
		{
			headers: {
				"Set-Cookie": serializeHostCookie(
					request,
					SIGNUP_COOKIE,
					await signupBinding(verifyToken),
					VERIFY_TTL_MS / 1000,
				),
			},
		},
	);
}
