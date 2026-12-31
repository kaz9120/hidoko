import { fill } from "app-kit/copy";
import { copy } from "../app/copy";
import type { Env } from "./types";

const FROM_ADDRESS = "no-reply@id.y-kaz.com";
const { mail: text } = copy;

interface Mail {
	to: string;
	subject: string;
	/** 1 つが 1 段落になる。 */
	paragraphs: string[];
	/** 最初の段落のあとに置くリンク。 */
	url?: string;
}

/**
 * 本番では Cloudflare Email Service の send_email binding で送信する。dev
 * （EMAIL_DEV_LOG=true）では送らずに console へ出し、`devUrl` を返す。画面の DEV ONLY の
 * 枠に出して、そのまま踏めるようにするため。
 */
async function send(env: Env, mail: Mail): Promise<{ devUrl?: string }> {
	if (env.EMAIL_DEV_LOG === "true") {
		console.warn("[hidoko-id] EMAIL_DEV_LOG=true: メールは送らない", mail);
		return { devUrl: mail.url };
	}
	const [first = "", ...rest] = mail.paragraphs;
	const link = mail.url ? [mail.url] : [];
	const p = (line: string) => `<p>${escapeHtml(line)}</p>`;
	await env.EMAIL.send({
		to: mail.to,
		from: FROM_ADDRESS,
		subject: mail.subject,
		text: [first, ...link, ...rest].join("\n\n"),
		html: [
			"<!doctype html>",
			'<html lang="ja"><body>',
			p(first),
			...link.map((url) => {
				const safe = escapeHtml(url);
				return `<p><a href="${safe}">${safe}</a></p>`;
			}),
			...rest.map(p),
			"</body></html>",
		].join("\n"),
	});
	return {};
}

export function sendVerificationEmail(
	env: Env,
	{ to, verifyUrl }: { to: string; verifyUrl: string },
) {
	return send(env, {
		to,
		subject: text.verify.subject,
		paragraphs: [text.verify.body, text.ignore],
		url: verifyUrl,
	});
}

export function sendPasswordResetEmail(
	env: Env,
	{ to, resetUrl }: { to: string; resetUrl: string },
) {
	return send(env, {
		to,
		subject: text.reset.subject,
		paragraphs: [text.reset.body, text.ignore],
		url: resetUrl,
	});
}

/**
 * 登録済みのメールアドレスで再びサインアップされたときの案内。画面では登録済みだと
 * 明かさない代わりに、本人の受信箱にだけ知らせる。
 */
export async function sendAccountExistsEmail(
	env: Env,
	{ to, signinUrl }: { to: string; signinUrl: string },
): Promise<void> {
	await send(env, {
		to,
		subject: text.accountExists.subject,
		paragraphs: [text.accountExists.body, text.ignore],
		url: signinUrl,
	});
}

/**
 * メールアドレス変更の確認リンクを「新しいメール」宛に送る。リンクを踏むと
 * users.email が新しい値に切り替わる。
 */
export function sendEmailChangeVerification(
	env: Env,
	{
		to,
		verifyUrl,
		currentEmail,
	}: { to: string; verifyUrl: string; currentEmail: string },
) {
	return send(env, {
		to,
		subject: text.emailChange.subject,
		paragraphs: [
			fill(text.emailChange.body, { email: currentEmail }),
			text.ignore,
		],
		url: verifyUrl,
	});
}

/**
 * メールアドレス変更が「旧メール宛」にも届ける通知。心当たりがないユーザーが
 * 気づけるように、リンクは付けず通知のみ。
 */
export async function sendEmailChangeNotice(
	env: Env,
	{ to, newEmail }: { to: string; newEmail: string },
): Promise<void> {
	await send(env, {
		to,
		subject: text.emailChangeNotice.subject,
		paragraphs: [
			fill(text.emailChangeNotice.body, { email: newEmail }),
			text.secure,
		],
	});
}

/**
 * パスキーが増えた、または消えたことを本人に知らせる。心当たりがなければ、乗っ取りに
 * 気づいて締め出せるようにする。
 */
export async function sendPasskeyNotice(
	env: Env,
	{ to, change }: { to: string; change: "added" | "removed" },
): Promise<void> {
	const { subject, body } =
		change === "added" ? text.passkeyAdded : text.passkeyRemoved;
	await send(env, {
		to,
		subject,
		paragraphs: [body, text.secure],
	});
}

function escapeHtml(value: string): string {
	return value
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;")
		.replace(/"/g, "&quot;")
		.replace(/'/g, "&#39;");
}
