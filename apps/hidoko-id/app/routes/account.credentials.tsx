// /account/credentials — ログインに使えるもの（メールアドレス、パスワード、Google、
// パスキー）を 1 画面に並べる。入力欄は「変更」を押したときだけ出す。
// メール変更は新メール宛のリンクが踏まれるまで反映されないため、ここからは
// 「リンクを送った」までを扱う。実際の切り替えは Worker の /verify-email-change が
// 終わると /account?email_change=ok でレイアウトに通知が出る。

import { fill } from "app-kit/copy";
import { type ReactNode, useState } from "react";
import { useOutletContext, useRevalidator } from "react-router";
import { AccountPage } from "~/components/account-page";
import { AuthButton } from "~/components/auth-button";
import { AuthField, AuthInput } from "~/components/auth-input";
import { GoogleGIcon } from "~/components/google-g-icon";
import {
	NewPasswordFields,
	useNewPassword,
} from "~/components/new-password-fields";
import { PasskeyList } from "~/components/passkey-list";
import {
	changePassword,
	redirectForReauth,
	requestEmailChange,
} from "~/lib/account-api";
import { errorMessage } from "~/lib/auth-api";
import { useCopy } from "~/lib/locale";
import { pageMeta } from "~/lib/page-meta";
import type { AccountContext } from "./account";

const PATH = "/account/credentials";

export const meta = () => pageMeta((copy) => copy.account.nav.credentials);

export default function AccountCredentialsRoute() {
	const copy = useCopy();
	const { login } = useOutletContext<AccountContext>();

	return (
		<AccountPage title={copy.account.nav.credentials}>
			<div className="flex flex-col divide-y divide-line-subtle border-line-subtle border-y">
				<EmailRow />
				<PasswordRow />
				{login.google ? (
					<Row
						title={
							<span className="flex items-center gap-2">
								<GoogleGIcon />
								Google
							</span>
						}
						value={login.google.email ?? copy.account.login.google}
					/>
				) : null}
				<Row title={copy.account.passkeys.title}>
					<PasskeyList />
				</Row>
			</div>
		</AccountPage>
	);
}

function EmailRow() {
	const copy = useCopy();
	const text = copy.account.email;
	const { user } = useOutletContext<AccountContext>();
	const [open, setOpen] = useState(false);
	const [newEmail, setNewEmail] = useState("");
	const [submitting, setSubmitting] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [sentTo, setSentTo] = useState<string | null>(null);
	const [devVerifyUrl, setDevVerifyUrl] = useState<string | null>(null);

	async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
		event.preventDefault();
		setSubmitting(true);
		setError(null);
		try {
			const res = await requestEmailChange({ newEmail });
			setSentTo(res.newEmail);
			setDevVerifyUrl(res.devVerifyUrl ?? null);
			setNewEmail("");
			setOpen(false);
		} catch (err) {
			if (redirectForReauth(err, PATH)) return;
			setError(errorMessage(err));
		} finally {
			setSubmitting(false);
		}
	}

	return (
		<Row
			title={copy.common.email}
			value={user.email}
			action={
				<ChangeButton
					name={copy.common.email}
					open={open}
					onToggle={() => {
						setSentTo(null);
						setOpen(!open);
					}}
				/>
			}
		>
			{sentTo ? (
				<Done>
					{fill(text.sent, { email: sentTo })}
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
			{open ? (
				<form onSubmit={onSubmit} className="flex max-w-[480px] flex-col gap-4">
					<AuthField label={text.newEmail} htmlFor="email-new" error={error}>
						<AuthInput
							id="email-new"
							type="email"
							autoComplete="off"
							autoFocus
							required
							placeholder="name@example.com"
							hasError={Boolean(error)}
							value={newEmail}
							onChange={(e) => setNewEmail(e.target.value)}
						/>
					</AuthField>
					<AuthButton
						type="submit"
						variant="primary"
						disabled={submitting || !newEmail.includes("@")}
					>
						{text.submit}
					</AuthButton>
				</form>
			) : null}
		</Row>
	);
}

function PasswordRow() {
	const copy = useCopy();
	const text = copy.account.password;
	const { login } = useOutletContext<AccountContext>();
	const { revalidate } = useRevalidator();
	const [open, setOpen] = useState(false);
	const [currentPassword, setCurrentPassword] = useState("");
	const next = useNewPassword();
	const [submitting, setSubmitting] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [done, setDone] = useState(false);

	async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
		event.preventDefault();
		if (!next.password) return;
		setSubmitting(true);
		setError(null);
		try {
			await changePassword({
				currentPassword: currentPassword || undefined,
				newPassword: next.password,
			});
			setDone(true);
			setOpen(false);
			setCurrentPassword("");
			next.reset();
			// Google だけの人が初めて設定したあとは、次から現在のパスワードを聞く。
			void revalidate();
		} catch (err) {
			if (redirectForReauth(err, PATH)) return;
			setError(errorMessage(err));
		} finally {
			setSubmitting(false);
		}
	}

	return (
		<Row
			title={copy.common.password}
			action={
				<ChangeButton
					name={copy.common.password}
					label={login.hasPassword ? undefined : copy.setPassword.submit}
					open={open}
					onToggle={() => {
						setDone(false);
						setOpen(!open);
					}}
				/>
			}
		>
			{done ? <Done>{text.changed}</Done> : null}
			{open ? (
				<form onSubmit={onSubmit} className="flex max-w-[480px] flex-col gap-4">
					<p className="m-0 text-[13px] text-fg-muted leading-[1.7]">
						{text.lead}
					</p>
					{login.hasPassword ? (
						<AuthField label={text.current} htmlFor="pw-current">
							<AuthInput
								id="pw-current"
								type="password"
								autoComplete="current-password"
								autoFocus
								required
								value={currentPassword}
								onChange={(e) => setCurrentPassword(e.target.value)}
							/>
						</AuthField>
					) : null}
					<NewPasswordFields state={next} error={error} />
					<AuthButton
						type="submit"
						variant="primary"
						disabled={
							submitting ||
							next.password === null ||
							(login.hasPassword && !currentPassword)
						}
					>
						{login.hasPassword ? text.submit : copy.setPassword.submit}
					</AuthButton>
				</form>
			) : null}
		</Row>
	);
}

/** ログイン方法 1 つ分。左に名前と今の値、右に操作、下に入力欄や一覧を置く。 */
function Row({
	title,
	value,
	action,
	children,
}: {
	title: ReactNode;
	value?: string;
	action?: ReactNode;
	children?: ReactNode;
}) {
	return (
		<section className="flex flex-col gap-4 py-5">
			<div className="flex min-h-8 items-center justify-between gap-4">
				<div className="min-w-0">
					<h2 className="m-0 font-medium text-[14px] text-fg-strong">
						{title}
					</h2>
					{value ? (
						<p className="mt-1 mb-0 break-all text-[13px] text-fg-muted">
							{value}
						</p>
					) : null}
				</div>
				{action}
			</div>
			{children}
		</section>
	);
}

function ChangeButton({
	name,
	label,
	open,
	onToggle,
}: {
	name: string;
	label?: string;
	open: boolean;
	onToggle: () => void;
}) {
	const copy = useCopy();
	return (
		<AuthButton
			size="sm"
			className="shrink-0"
			aria-expanded={open}
			aria-label={
				open || label
					? undefined
					: fill(copy.account.login.changeLabel, { name })
			}
			onClick={onToggle}
		>
			{open ? copy.authorize.cancel : (label ?? copy.account.login.change)}
		</AuthButton>
	);
}

function Done({ children }: { children: ReactNode }) {
	return (
		<div className="rounded-md border border-success/35 bg-success/14 px-3.5 py-3 text-[13px] text-success">
			{children}
		</div>
	);
}
