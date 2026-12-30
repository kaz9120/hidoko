// /account/apps — このアカウントにつないだアプリの一覧と取り消し。

import { Plug } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { AuthButton } from "~/components/auth-button";
import { Mark } from "~/components/mark";
import {
	type Connection,
	fetchConnections,
	revokeConnection,
} from "~/lib/account-api";
import { ApiError } from "~/lib/auth-api";
import { describeScope } from "~/lib/scopes";

export function meta() {
	return [
		{ title: "接続済みアプリ｜アカウント" },
		{ name: "robots", content: "noindex,nofollow" },
	];
}

export default function AccountAppsRoute() {
	const [connections, setConnections] = useState<Connection[] | null>(null);
	const [error, setError] = useState<string | null>(null);
	const [busyId, setBusyId] = useState<string | null>(null);

	const load = useCallback(async () => {
		try {
			setConnections(await fetchConnections());
		} catch (err) {
			setError(
				err instanceof ApiError
					? err.message
					: "接続済みアプリを取得できなかった",
			);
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
			setError(
				err instanceof ApiError ? err.message : "接続を切ることができなかった",
			);
		} finally {
			setBusyId(null);
		}
	}

	return (
		<div className="flex flex-col gap-6">
			<header>
				<Mark tone="ember">接続済みアプリ</Mark>
				<h1 className="mt-2 mb-1 font-medium text-[22px] text-fg-strong tracking-[-0.01em]">
					このアカウントを使えるアプリ
				</h1>
				<p className="m-0 text-[13px] text-fg-muted leading-[1.7]">
					身に覚えのないアプリや、使わなくなったアプリは切る
				</p>
			</header>

			{error ? <p className="text-[12px] text-danger">{error}</p> : null}

			{connections == null ? (
				error ? null : (
					<p className="text-[13px] text-fg-subtle">読み込み中…</p>
				)
			) : connections.length === 0 ? (
				<p className="text-[13px] text-fg-subtle">つないだアプリはまだない</p>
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
									{[
										`${item.appName}を使う`,
										...item.scopes.map(describeScope),
									].join("、")}
								</p>
								<p className="mt-1 mb-0 break-all font-mono text-[11px] text-fg-subtle">
									{item.clientDomain ? `${item.clientDomain}・` : ""}
									{new Date(item.createdAt).toLocaleDateString("ja-JP")} に接続
								</p>
							</div>
							<AuthButton
								size="sm"
								variant="ghost"
								aria-label={`${item.clientName} の接続を切る`}
								disabled={busyId !== null}
								onClick={() => onRevoke(item.id)}
							>
								{busyId === item.id ? "切断中…" : "切る"}
							</AuthButton>
						</li>
					))}
				</ul>
			)}
		</div>
	);
}
