import { ArrowLeft, MailCheck } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { AuthButton } from "~/components/auth-button";
import { LogoMark } from "~/components/logo-mark";
import { Mark } from "~/components/mark";
import { TurnstileSlot } from "~/components/turnstile-slot";
import { ApiError, resendVerification } from "~/lib/auth-api";
import { safeDevUrl } from "~/lib/dev-url";
import { turnstileToken } from "~/lib/turnstile";

export function meta() {
	return [
		{ title: "メールを確認｜アカウント" },
		{ name: "robots", content: "noindex,nofollow" },
	];
}

const RESEND_COOLDOWN_SEC = 60;

// MX ベースで受信箱への直リンクを推測する。Gmail / iCloud / Outlook のみ対応。
function inboxUrl(email: string): string | null {
	const at = email.lastIndexOf("@");
	if (at < 0) return null;
	const domain = email.slice(at + 1).toLowerCase();
	if (domain === "gmail.com" || domain === "googlemail.com")
		return "https://mail.google.com/";
	if (domain === "icloud.com" || domain === "me.com" || domain === "mac.com")
		return "https://www.icloud.com/mail";
	if (
		domain === "outlook.com" ||
		domain === "hotmail.com" ||
		domain === "live.com"
	)
		return "https://outlook.live.com/mail/";
	return null;
}

export default function VerifyEmailRoute() {
	const [params, setParams] = useSearchParams();
	const email = params.get("email") ?? "";
	const devVerifyUrl = safeDevUrl(params.get("dev_verify_url"), "/verify");

	const [resendCooldown, setResendCooldown] = useState(RESEND_COOLDOWN_SEC);
	const [resending, setResending] = useState(false);
	const turnstileRef = useRef<HTMLDivElement>(null);
	const [error, setError] = useState<string | null>(null);
	useEffect(() => {
		if (resendCooldown <= 0) return;
		const id = window.setTimeout(() => setResendCooldown((s) => s - 1), 1000);
		return () => window.clearTimeout(id);
	}, [resendCooldown]);

	async function onResend() {
		setError(null);
		setResending(true);
		try {
			const res = await resendVerification({
				email,
				turnstileToken: await turnstileToken(turnstileRef.current),
			});
			if (res.devVerifyUrl) {
				const next = new URLSearchParams(params);
				next.set("dev_verify_url", res.devVerifyUrl);
				setParams(next, { replace: true });
			}
			setResendCooldown(RESEND_COOLDOWN_SEC);
		} catch (err) {
			setError(
				err instanceof ApiError
					? err.message
					: "再送できなかった。時間をおいてやり直す",
			);
		} finally {
			setResending(false);
		}
	}

	const inbox = inboxUrl(email);

	return (
		<main className="relative grid min-h-dvh place-items-center bg-surface px-6 py-12 text-fg">
			<div className="absolute inset-x-6 top-6 flex items-center">
				<LogoMark size={22} title="アカウント" />
			</div>

			<div className="w-full max-w-[420px] text-center">
				<div
					className="mx-auto mb-5 inline-flex size-14 items-center justify-center rounded-full border bg-brand/14"
					style={{
						borderColor:
							"color-mix(in oklab, var(--color-brand) 32%, transparent)",
					}}
				>
					<MailCheck aria-hidden className="size-6 text-brand" />
				</div>

				<Mark tone="ember">メール確認</Mark>
				<h1 className="mt-2 mb-3.5 font-medium text-[22px] text-fg-strong">
					受信箱を開く
				</h1>
				<p className="mb-2 text-[13px] text-fg-muted leading-[1.75]">
					{email ? (
						<>
							<span className="font-mono text-[12px] text-fg">{email}</span>
							{" 宛に"}
						</>
					) : null}
					確認リンクを送った。リンクを開くと、サインアップが完了する
				</p>

				<div className="mt-6 flex justify-center gap-2.5">
					{inbox ? (
						<AuthButton
							size="sm"
							onClick={() => {
								window.open(inbox, "_blank", "noopener");
							}}
						>
							受信箱を開く
						</AuthButton>
					) : null}
					<AuthButton
						size="sm"
						variant="ghost"
						onClick={onResend}
						disabled={resending || resendCooldown > 0 || !email}
					>
						{resendCooldown > 0 ? `再送（${resendCooldown}秒後）` : "再送する"}
					</AuthButton>
				</div>
				<div className="mt-3">
					<TurnstileSlot ref={turnstileRef} />
				</div>
				{error ? <p className="mt-3 text-[12px] text-danger">{error}</p> : null}

				<p className="mt-6 font-mono text-[11px] tracking-[0.1em] text-fg-subtle">
					違うメールで作成{" "}
					<Link to="/signup" className="text-brand hover:text-brand-hover">
						→
					</Link>
				</p>

				{devVerifyUrl ? (
					// dev で Email Service の宛先が未設定のとき、ここに検証 URL を出してそのまま踏める。
					// prod では /api/signup 側で発行されないため、このブロックは表示されない。
					<div className="mt-8 rounded-md border border-line bg-surface-overlay p-4 text-left">
						<Mark tone="ember">DEV ONLY</Mark>
						<p className="mt-2 mb-2 text-[12px] text-fg-muted">
							sender 未設定のため検証リンクをここに表示する
						</p>
						<a
							href={devVerifyUrl}
							className="break-all font-mono text-[11px] text-brand hover:text-brand-hover"
						>
							{devVerifyUrl}
						</a>
					</div>
				) : null}

				<div className="mt-8">
					<Link
						to="/signin"
						className="inline-flex items-center gap-1.5 font-medium text-[13px] text-brand hover:text-brand-hover"
					>
						<ArrowLeft aria-hidden className="size-3.5" />
						サインインに戻る
					</Link>
				</div>
			</div>
		</main>
	);
}
