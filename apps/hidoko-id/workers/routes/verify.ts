import { audit } from "../audit";
import { readHostCookie, serializeHostCookie } from "../cookies";
import { sendVerificationEmail } from "../email";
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

export const VERIFY_TTL_MS = 24 * 60 * 60 * 1000;
export const SIGNUP_COOKIE = "hidoko_signup";

/**
 * サインアップしたブラウザに持たせる照合値。トークンからしか計算できず、照合値から
 * トークンには戻せない。
 */
export function signupBinding(verifyToken: string): Promise<string> {
	return sha256Hex(`signup:${verifyToken}`);
}

const VALID_TOKEN_USER =
	"SELECT user_id FROM email_verification_tokens WHERE token_hash = ? AND used_at IS NULL AND expires_at >= ?";

/**
 * GET /verify?token=…
 *
 * リンクを開いたブラウザがサインアップしたブラウザと同じなら、その場で確認を終える。
 * 違うときは確認を終えず、パスワードを決める画面へ送る。他人が先にこのメールアドレスと
 * 自分のパスワードで登録していても、本人がリンクを開いただけではそのパスワードが
 * 有効にならない。メールの安全性検査がリンクを先に開いても、トークンは消費されない。
 */
export async function handleVerify(
	request: Request,
	env: Env,
): Promise<Response> {
	const url = new URL(request.url);
	const token = url.searchParams.get("token");
	if (!token) return Response.redirect(new URL("/signup", url).href, 302);

	const tokenHash = await sha256Hex(token);
	const t = now();
	const valid = await env.DB.prepare(VALID_TOKEN_USER)
		.bind(tokenHash, t)
		.first<{ user_id: string }>();
	if (!valid) return expired(url);

	if (readHostCookie(request, SIGNUP_COOKIE) !== (await signupBinding(token))) {
		const next = new URL("/verify-email/password", url);
		next.searchParams.set("token", token);
		return Response.redirect(next.href, 302);
	}

	const [verified] = await env.DB.batch<{ id: string; email: string }>([
		env.DB.prepare(
			`UPDATE users SET email_verified = 1, updated_at = ?
			 WHERE id = (${VALID_TOKEN_USER}) RETURNING id, email`,
		).bind(t, tokenHash, t),
		consumeToken(env, tokenHash, t),
	]);
	const user = verified?.results[0];
	if (!user) return expired(url);
	audit("email_verified", { userId: user.id });

	const next = new URL("/signin", url);
	next.searchParams.set("email", user.email);
	next.searchParams.set("verified", "1");
	return new Response(null, {
		status: 302,
		headers: {
			Location: next.href,
			"Set-Cookie": serializeHostCookie(request, SIGNUP_COOKIE, "", 0),
		},
	});
}

/**
 * POST /api/verify/confirm
 * サインアップと別のブラウザでリンクを開いた人が、パスワードを決めて確認を終える。
 */
export async function handleVerifyConfirm(
	request: Request,
	env: Env,
): Promise<Response> {
	const body = await readJson<{ token: string; password: string }>(request);
	if (!body) return jsonError(400, "リクエストボディが不正", "bad_json");
	const password = str(body.password);
	if (!isAcceptablePassword(password)) {
		return jsonError(
			400,
			"パスワードは英数字を含む 12 文字以上が必要",
			"invalid_password",
		);
	}
	if (!(await allowClient(env, request))) return tooManyRequests();

	const tokenHash = await sha256Hex(str(body.token));
	const passwordHash = await hashPassword(password);
	const t = now();
	const [verified] = await env.DB.batch<{ id: string; email: string }>([
		env.DB.prepare(
			`UPDATE users SET email_verified = 1, password_hash = ?, updated_at = ?
			 WHERE id = (${VALID_TOKEN_USER}) RETURNING id, email`,
		).bind(passwordHash, t, tokenHash, t),
		consumeToken(env, tokenHash, t),
	]);
	const user = verified?.results[0];
	if (!user) {
		return jsonError(
			410,
			"このリンクは使えない。最初からやり直す",
			"token_expired",
		);
	}
	audit("email_verified", { userId: user.id });
	return jsonOk({ email: user.email });
}

/**
 * POST /api/verify/resend
 * 確認メールを送り直す。照合用の cookie は渡さない。他人が登録した分を本人が再送した
 * 場合に、他人のパスワードのまま確認が終わるのを防ぐため。
 */
export async function handleVerifyResend(
	request: Request,
	env: Env,
	ctx: ExecutionContext,
): Promise<Response> {
	const body = await readJson<{ email: string; turnstileToken: string }>(
		request,
	);
	const email = parseEmail(body?.email);
	if (!email) {
		return jsonError(400, "メールアドレスの形式が正しくない", "invalid_email");
	}
	if (!(await allowClient(env, request))) return tooManyRequests();
	const bot = await rejectBot(env, request, body?.turnstileToken);
	if (bot) return bot;

	const baseUrl = baseUrlOf(env, request);
	const devVerifyUrl = await inBackground(env, ctx, "resend", async () => {
		if (!(await allowMail(env, email))) return undefined;
		const token = randomToken();
		const t = now();
		const [, inserted] = await env.DB.batch([
			env.DB.prepare(
				`DELETE FROM email_verification_tokens
				 WHERE user_id IN (SELECT id FROM users WHERE email = ? AND email_verified = 0)`,
			).bind(email),
			env.DB.prepare(
				`INSERT INTO email_verification_tokens (token_hash, user_id, created_at, expires_at)
				 SELECT ?, id, ?, ? FROM users WHERE email = ? AND email_verified = 0
				 RETURNING user_id`,
			).bind(await sha256Hex(token), t, t + VERIFY_TTL_MS, email),
		]);
		if (!inserted?.results.length) return undefined;
		const sent = await sendVerificationEmail(env, {
			to: email,
			verifyUrl: `${baseUrl}/verify?token=${encodeURIComponent(token)}`,
		});
		return sent.devUrl;
	});
	return jsonOk({ email, ...(devVerifyUrl ? { devVerifyUrl } : {}) });
}

function consumeToken(env: Env, tokenHash: string, t: number) {
	return env.DB.prepare(
		"UPDATE email_verification_tokens SET used_at = ? WHERE token_hash = ? AND used_at IS NULL AND expires_at >= ?",
	).bind(t, tokenHash, t);
}

function expired(url: URL): Response {
	const next = new URL("/signup", url);
	next.searchParams.set("expired", "1");
	return Response.redirect(next.href, 302);
}
