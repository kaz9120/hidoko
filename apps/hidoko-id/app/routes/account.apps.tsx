// /account/apps — このアカウントにつないだアプリの一覧と取り消し。

import { fill } from "app-kit/copy";
import { Plug } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { AccountPage, Note } from "~/components/account-page";
import { AuthButton } from "~/components/auth-button";
import {
	type Connection,
	fetchConnections,
	revokeConnection,
} from "~/lib/account-api";
import { errorMessage } from "~/lib/auth-api";
import { formatDate } from "~/lib/format";
import { useCopy, useLocale } from "~/lib/locale";
import { pageMeta } from "~/lib/page-meta";
import { permissions } from "~/lib/permissions";

export const meta = () => pageMeta((copy) => copy.account.nav.apps);

export default function AccountAppsRoute() {
	const copy = useCopy();
	const locale = useLocale();
	const text = copy.account.apps;
	const [connections, setConnections] = useState<Connection[] | null>(null);
	const [error, setError] = useState<string | null>(null);
	const [busyId, setBusyId] = useState<string | null>(null);

	const load = useCallback(async () => {
		try {
			setConnections(await fetchConnections());
		} catch (err) {
			setError(errorMessage(err));
		}
	}, []);

	useEffect(() => {
		load();
	}, [load]);

	async function onRevoke(id: string) {
		setBusyId(id);
		setError(null);
		try {
			await revokeConnection(id);
			setConnections(
				(current) => current?.filter((item) => item.id !== id) ?? null,
			);
		} catch (err) {
			setError(errorMessage(err));
		} finally {
			setBusyId(null);
		}
	}

	return (
		<AccountPage title={copy.account.nav.apps} error={error}>
			{connections == null ? (
				error ? null : (
					<Note>{copy.common.loading}</Note>
				)
			) : connections.length === 0 ? (
				<Note>{text.empty}</Note>
			) : (
				<ul className="m-0 flex flex-col gap-2.5 p-0">
					{connections.map((item) => (
						<li
							key={item.id}
							className="flex items-start gap-4 rounded-md border border-line bg-surface-overlay px-4 py-3.5"
						>
							<Plug aria-hidden className="mt-1 size-4 text-brand" />
							<div className="min-w-0 flex-1">
								<p className="m-0 break-words text-[14px] text-fg-strong">
									{item.clientName}
								</p>
								<p className="mt-1 mb-0 break-words text-[12px] text-fg-muted leading-[1.7]">
									{permissions(copy, item).join(copy.common.listSeparator)}
								</p>
								<p className="mt-1 mb-0 break-words font-mono text-[11px] text-fg-subtle">
									{item.clientDomain ? `${item.clientDomain} · ` : ""}
									{fill(text.created, {
										date: formatDate(locale, item.createdAt),
									})}
								</p>
							</div>
							<AuthButton
								size="sm"
								variant="ghost"
								aria-label={fill(text.disconnectLabel, {
									name: item.clientName,
								})}
								disabled={busyId !== null}
								onClick={() => onRevoke(item.id)}
							>
								{text.disconnect}
							</AuthButton>
						</li>
					))}
				</ul>
			)}
		</AccountPage>
	);
}
