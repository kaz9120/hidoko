// /account/danger — 「危険な操作」セクション。今のところアカウント削除のみ。
// 確認のために自分のメールアドレスを入力してもらう（タイポ防止のリチュアル）。

import { fill } from "app-kit/copy";
import { Trash2 } from "lucide-react";
import { useState } from "react";
import { useOutletContext } from "react-router";
import { AccountPage } from "~/components/account-page";
import { AuthButton } from "~/components/auth-button";
import { AuthField, AuthInput } from "~/components/auth-input";
import { deleteAccount, redirectForReauth } from "~/lib/account-api";
import { errorMessage } from "~/lib/auth-api";
import { useCopy } from "~/lib/locale";
import { pageMeta } from "~/lib/page-meta";
import type { AccountContext } from "./account";

export const meta = () => pageMeta((copy) => copy.account.nav.delete);

export default function AccountDangerRoute() {
	const copy = useCopy();
	const text = copy.account.delete;
	const { user } = useOutletContext<AccountContext>();
	const [confirmEmail, setConfirmEmail] = useState("");
	const [submitting, setSubmitting] = useState(false);
	const [error, setError] = useState<string | null>(null);

	const matches = confirmEmail.trim().toLowerCase() === user.email;

	async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
		event.preventDefault();
		if (!matches) return;
		setSubmitting(true);
		setError(null);
		try {
			await deleteAccount({ confirmEmail });
			window.location.href = "/signin";
		} catch (err) {
			if (redirectForReauth(err, "/account/danger")) return;
			setError(errorMessage(err));
			setSubmitting(false);
		}
	}

	return (
		<AccountPage title={copy.account.nav.delete} lead={text.lead}>
			<form onSubmit={onSubmit} className="flex max-w-[480px] flex-col gap-4">
				<AuthField
					label={fill(text.confirm, { email: user.email })}
					htmlFor="danger-confirm-email"
					error={error}
				>
					<AuthInput
						id="danger-confirm-email"
						type="email"
						autoComplete="off"
						hasError={Boolean(error)}
						value={confirmEmail}
						onChange={(e) => setConfirmEmail(e.target.value)}
					/>
				</AuthField>

				<AuthButton
					type="submit"
					variant="danger"
					size="md"
					disabled={submitting || !matches}
				>
					<Trash2 aria-hidden className="size-4" />
					{text.submit}
				</AuthButton>
			</form>
		</AccountPage>
	);
}
