// /account/credentials — メール変更 + パスワード変更を 1 画面で。
// メール変更は新メール宛のリンクが踏まれるまで反映されないため、ここからは
// 「リンクを送った」までを扱う。実際の切り替えは Worker の /verify-email-change が
// 終わると /account?email_change=ok でレイアウトに通知が出る。

import { fill } from "app-kit/copy";
import { type ReactNode, useState } from "react";
import { useOutletContext, useSearchParams } from "react-router";
import { AccountPage } from "~/components/account-page";
import { AuthButton } from "~/components/auth-button";
import { AuthField, AuthInput } from "~/components/auth-input";
import {
	NewPasswordFields,
	useNewPassword,
} from "~/components/new-password-fields";
import {
	changePassword,
	redirectForReauth,
	requestEmailChange,
} from "~/lib/account-api";
import { errorMessage } from "~/lib/auth-api";
import { useCopy } from "~/lib/locale";
import { pageMeta } from "~/lib/page-meta";
import type { AccountContext } from "./account";

export const meta = () => pageMeta((copy) => copy.account.nav.credentials);

export default function AccountCredentialsRoute() {
	const copy = useCopy();
	const { email: emailText, password: passwordText } = copy.account;
	const { user } = useOutletContext<AccountContext>();
	const [searchParams] = useSearchParams();

	// パスワード変更
	const [currentPassword, setCurrentPassword] = useState("");
	const next = useNewPassword();
	const [pwSubmitting, setPwSubmitting] = useState(false);
	const [pwError, setPwError] = useState<string | null>(null);
	const [pwDone, setPwDone] = useState(false);

	const canSubmitPw =
		!pwSubmitting &&
		next.password !== null &&
		(searchParams.get("set_password") === "1" || currentPassword.length > 0);

	async function onSubmitPassword(event: React.FormEvent<HTMLFormElement>) {
		event.preventDefault();
		if (!next.password) return;
		setPwSubmitting(true);
		setPwError(null);
		setPwDone(false);
		try {
			await changePassword({
				currentPassword: currentPassword || undefined,
				newPassword: next.password,
			});
			setPwDone(true);
			setCurrentPassword("");
			next.reset();
		} catch (err) {
			if (redirectForReauth(err, "/account/credentials")) return;
			setPwError(errorMessage(err));
		} finally {
			setPwSubmitting(false);
		}
	}

	// メール変更
	const [newEmail, setNewEmail] = useState("");
	const [emailSubmitting, setEmailSubmitting] = useState(false);
	const [emailError, setEmailError] = useState<string | null>(null);
	const [emailSentTo, setEmailSentTo] = useState<string | null>(null);
	const [devVerifyUrl, setDevVerifyUrl] = useState<string | null>(null);

	async function onSubmitEmail(event: React.FormEvent<HTMLFormElement>) {
		event.preventDefault();
		setEmailSubmitting(true);
		setEmailError(null);
		try {
			const res = await requestEmailChange({ newEmail });
			setEmailSentTo(res.newEmail);
			setDevVerifyUrl(res.devVerifyUrl ?? null);
			setNewEmail("");
		} catch (err) {
			if (redirectForReauth(err, "/account/credentials")) return;
			setEmailError(errorMessage(err));
		} finally {
			setEmailSubmitting(false);
		}
	}

	return (
		<div className="flex flex-col gap-10">
			<AccountPage title={copy.common.email} lead={emailText.lead}>
				<p className="m-0 break-all text-[14px] text-fg-strong">{user.email}</p>

				{emailSentTo ? (
					<Done>
						{fill(emailText.sent, { email: emailSentTo })}
						{devVerifyUrl ? (
							<a
								href={devVerifyUrl}
								className="mt-2 block break-all font-mono text-[11px] text-brand hover:text-brand-hover"
							>
								DEV ONLY: {devVerifyUrl}
							</a>
						) : null}
					</Done>
				) : null}

				<form
					onSubmit={onSubmitEmail}
					className="flex max-w-[480px] flex-col gap-4"
				>
					<AuthField
						label={emailText.newEmail}
						htmlFor="email-new"
						error={emailError}
					>
						<AuthInput
							id="email-new"
							type="email"
							autoComplete="off"
							required
							placeholder="name@example.com"
							hasError={Boolean(emailError)}
							value={newEmail}
							onChange={(e) => setNewEmail(e.target.value)}
						/>
					</AuthField>
					<AuthButton
						type="submit"
						variant="primary"
						disabled={emailSubmitting || !newEmail.includes("@")}
					>
						{emailText.submit}
					</AuthButton>
				</form>
			</AccountPage>

			<div className="h-px bg-line-subtle" />

			<AccountPage title={copy.common.password} lead={passwordText.lead}>
				{pwDone ? <Done>{passwordText.changed}</Done> : null}

				<form
					onSubmit={onSubmitPassword}
					className="flex max-w-[480px] flex-col gap-4"
				>
					<AuthField label={passwordText.current} htmlFor="pw-current">
						<AuthInput
							id="pw-current"
							type="password"
							autoComplete="current-password"
							value={currentPassword}
							onChange={(e) => setCurrentPassword(e.target.value)}
						/>
					</AuthField>
					<NewPasswordFields state={next} error={pwError} />
					<AuthButton type="submit" variant="primary" disabled={!canSubmitPw}>
						{passwordText.submit}
					</AuthButton>
				</form>
			</AccountPage>
		</div>
	);
}

function Done({ children }: { children: ReactNode }) {
	return (
		<div className="rounded-md border border-success/35 bg-success/14 px-3.5 py-3 text-[13px] text-success">
			{children}
		</div>
	);
}
