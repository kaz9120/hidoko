// /account のデフォルト画面（プロフィール）。表示名とアバター URL を、その場で直す。
// 認証は親レイアウト（routes/account.tsx）の clientLoader が保証する。

import { useState } from "react";
import { useOutletContext, useRevalidator } from "react-router";
import { AccountPage } from "~/components/account-page";
import { AuthButton } from "~/components/auth-button";
import { AuthField, AuthInput } from "~/components/auth-input";
import { updateProfile } from "~/lib/account-api";
import { errorMessage } from "~/lib/auth-api";
import { useCopy } from "~/lib/locale";
import { pageMeta } from "~/lib/page-meta";
import type { AccountContext } from "./account";

export const meta = () => pageMeta((copy) => copy.account.nav.profile);

export default function AccountProfileRoute() {
	const copy = useCopy();
	const text = copy.account.profile;
	const { user } = useOutletContext<AccountContext>();
	const { revalidate } = useRevalidator();

	const [displayName, setDisplayName] = useState(user.displayName ?? "");
	const [avatarUrl, setAvatarUrl] = useState(user.avatarUrl ?? "");
	const [submitting, setSubmitting] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [savedAt, setSavedAt] = useState<number | null>(null);

	async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
		event.preventDefault();
		setSubmitting(true);
		setError(null);
		setSavedAt(null);
		try {
			await updateProfile({
				displayName: displayName.trim() || null,
				avatarUrl: avatarUrl.trim() || null,
			});
			setSavedAt(Date.now());
			// 親が持つ user を読み直す。しないと、別の画面から戻ったときに保存前の値が出る。
			void revalidate();
		} catch (err) {
			setError(errorMessage(err));
		} finally {
			setSubmitting(false);
		}
	}

	return (
		<AccountPage title={copy.account.nav.profile}>
			<form onSubmit={onSubmit} className="flex max-w-[480px] flex-col gap-4">
				<AuthField label={text.displayName} htmlFor="profile-display-name">
					<AuthInput
						id="profile-display-name"
						maxLength={60}
						value={displayName}
						onChange={(e) => setDisplayName(e.target.value)}
					/>
				</AuthField>

				<AuthField
					label={text.avatarUrl}
					htmlFor="profile-avatar"
					error={error}
				>
					<AuthInput
						id="profile-avatar"
						type="url"
						placeholder="https://example.com/avatar.jpg"
						hasError={Boolean(error)}
						value={avatarUrl}
						onChange={(e) => setAvatarUrl(e.target.value)}
					/>
				</AuthField>

				<div className="flex items-center gap-4">
					<AuthButton
						type="submit"
						variant="primary"
						size="md"
						disabled={submitting}
					>
						{copy.common.save}
					</AuthButton>
					{savedAt ? (
						<span className="text-[13px] text-fg-muted">{text.saved}</span>
					) : null}
				</div>
			</form>
		</AccountPage>
	);
}
