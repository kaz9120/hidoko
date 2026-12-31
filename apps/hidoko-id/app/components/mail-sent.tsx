import { Fill, fill } from "app-kit/copy";
import { MailCheck } from "lucide-react";
import { type ReactNode, useEffect, useState } from "react";
import { AuthButton } from "~/components/auth-button";
import { AuthPage, Lead, PageTitle } from "~/components/auth-page";
import { BackToLogin } from "~/components/back-to-login";
import type { Copy } from "~/copy";
import { errorMessage } from "~/lib/auth-api";
import { useCopy } from "~/lib/locale";

const RESEND_COOLDOWN_SEC = 60;

// ドメインから受信箱への直リンクを推測する。Gmail / iCloud / Outlook のみ対応。
function inboxUrl(email: string): string | null {
	const domain = email.slice(email.lastIndexOf("@") + 1).toLowerCase();
	if (["gmail.com", "googlemail.com"].includes(domain))
		return "https://mail.google.com/";
	if (["icloud.com", "me.com", "mac.com"].includes(domain))
		return "https://www.icloud.com/mail";
	if (["outlook.com", "hotmail.com", "live.com"].includes(domain))
		return "https://outlook.live.com/mail/";
	return null;
}

interface MailSentProps {
	email: string;
	text: Copy["mailSent"]["verify" | "reset"];
	onResend: () => Promise<void>;
	/** dev でメールを送らないとき、ここにリンクを出してそのまま踏めるようにする。 */
	devUrl: string | null;
	children?: ReactNode;
}

/** メールを送ったあとの、受信箱へ案内する画面。 */
export function MailSent({
	email,
	text,
	onResend,
	devUrl,
	children,
}: MailSentProps) {
	const copy = useCopy();
	const [cooldown, setCooldown] = useState(RESEND_COOLDOWN_SEC);
	const [resending, setResending] = useState(false);
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		if (cooldown <= 0) return;
		const id = window.setTimeout(() => setCooldown((s) => s - 1), 1000);
		return () => window.clearTimeout(id);
	}, [cooldown]);

	async function resend() {
		setError(null);
		setResending(true);
		try {
			await onResend();
			setCooldown(RESEND_COOLDOWN_SEC);
		} catch (err) {
			setError(errorMessage(err));
		} finally {
			setResending(false);
		}
	}

	const inbox = inboxUrl(email);

	return (
		<AuthPage className="text-center">
			<div className="mx-auto mb-5 inline-flex size-14 items-center justify-center rounded-full border border-brand/32 bg-brand/14">
				<MailCheck aria-hidden className="size-6 text-brand" />
			</div>
			<PageTitle>{copy.mailSent.title}</PageTitle>
			<Lead>
				<Fill
					text={text}
					values={{
						email: <span className="break-all text-fg-strong">{email}</span>,
					}}
				/>
			</Lead>

			<div className="mt-6 flex justify-center gap-2.5">
				{inbox ? (
					<AuthButton
						size="sm"
						onClick={() => window.open(inbox, "_blank", "noopener")}
					>
						{copy.mailSent.openInbox}
					</AuthButton>
				) : null}
				<AuthButton
					size="sm"
					variant="ghost"
					onClick={resend}
					disabled={resending || cooldown > 0}
				>
					{cooldown > 0
						? fill(copy.mailSent.resendWait, { seconds: cooldown })
						: copy.mailSent.resend}
				</AuthButton>
			</div>
			{error ? <p className="mt-3 text-[12px] text-danger">{error}</p> : null}
			{children}

			{devUrl ? (
				<a
					href={devUrl}
					className="mt-8 block break-all rounded-md border border-line bg-surface-overlay p-4 text-left font-mono text-[11px] text-brand hover:text-brand-hover"
				>
					DEV ONLY: {devUrl}
				</a>
			) : null}

			<BackToLogin />
		</AuthPage>
	);
}
