// /account/passkeys — パスキーの登録と削除。

import { fill } from "app-kit/copy";
import { KeyRound, Plus } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { AccountPage, Note } from "~/components/account-page";
import { AuthButton } from "~/components/auth-button";
import {
	deletePasskey,
	fetchPasskeys,
	type Passkey,
	redirectForReauth,
} from "~/lib/account-api";
import { formatDate } from "~/lib/format";
import { useCopy, useLocale } from "~/lib/locale";
import { pageMeta } from "~/lib/page-meta";
import {
	passkeyErrorMessage,
	registerPasskey,
	supportsPasskeys,
} from "~/lib/passkeys";

const PATH = "/account/passkeys";

export const meta = () => pageMeta((copy) => copy.account.nav.passkeys);

export default function AccountPasskeysRoute() {
	const copy = useCopy();
	const locale = useLocale();
	const text = copy.account.passkeys;
	const [passkeys, setPasskeys] = useState<Passkey[] | null>(null);
	const [error, setError] = useState<string | null>(null);
	/** 処理中のパスキーの ID。登録中は "new"。 */
	const [busy, setBusy] = useState<string | null>(null);

	const load = useCallback(async () => {
		try {
			setPasskeys(await fetchPasskeys());
		} catch (err) {
			setError(passkeyErrorMessage(err));
		}
	}, []);

	useEffect(() => {
		load();
	}, [load]);

	async function run(id: string, action: () => Promise<void>): Promise<void> {
		setBusy(id);
		setError(null);
		try {
			await action();
			await load();
		} catch (err) {
			if (redirectForReauth(err, PATH)) return;
			setError(passkeyErrorMessage(err));
		} finally {
			setBusy(null);
		}
	}

	return (
		<AccountPage
			title={copy.account.nav.passkeys}
			lead={text.lead}
			error={error}
		>
			{passkeys == null ? (
				error ? null : (
					<Note>{copy.common.loading}</Note>
				)
			) : passkeys.length === 0 ? (
				<Note>{text.empty}</Note>
			) : (
				<ul className="m-0 flex flex-col gap-2.5 p-0">
					{passkeys.map((item) => (
						<li
							key={item.id}
							className="flex items-start gap-4 rounded-md border border-line bg-surface-overlay px-4 py-3.5"
						>
							<KeyRound aria-hidden className="mt-1 size-4 text-brand" />
							<div className="min-w-0 flex-1">
								<p className="m-0 break-words text-[14px] text-fg-strong">
									{item.name}
								</p>
								<p className="mt-1 mb-0 text-[12px] text-fg-subtle">
									{fill(text.created, {
										date: formatDate(locale, item.createdAt),
									})}
									{item.lastUsedAt
										? ` · ${fill(text.lastUsed, { date: formatDate(locale, item.lastUsedAt) })}`
										: null}
								</p>
							</div>
							<AuthButton
								size="sm"
								variant="ghost"
								aria-label={fill(text.removeLabel, {
									name: item.name,
									date: formatDate(locale, item.createdAt),
								})}
								disabled={busy !== null}
								onClick={() => run(item.id, () => deletePasskey(item.id))}
							>
								{text.remove}
							</AuthButton>
						</li>
					))}
				</ul>
			)}

			{supportsPasskeys() ? (
				<div>
					<AuthButton
						variant="primary"
						disabled={busy !== null || passkeys == null}
						onClick={() => run("new", registerPasskey)}
					>
						<Plus aria-hidden className="size-4" />
						{text.add}
					</AuthButton>
				</div>
			) : (
				<Note>{text.unsupported}</Note>
			)}
		</AccountPage>
	);
}
