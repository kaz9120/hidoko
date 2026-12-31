// /account/sessions — セッション一覧と失効操作。
// このページで「いま開いている端末」と「過去の端末」の差を見せて、不審なセッションを
// 個別に失効できるようにする。「ぜんぶサインアウト」で current 以外をまとめて失効。

import { fill } from "app-kit/copy";
import { Clock, LogOut, Monitor } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { AccountPage, Note } from "~/components/account-page";
import { AuthButton } from "~/components/auth-button";
import type { Copy } from "~/copy";
import {
	fetchSessions,
	revokeOtherSessions,
	revokeSession,
	type SessionSummary,
} from "~/lib/account-api";
import { errorMessage } from "~/lib/auth-api";
import { formatDateTime } from "~/lib/format";
import { useCopy, useLocale } from "~/lib/locale";
import { pageMeta } from "~/lib/page-meta";

export const meta = () => pageMeta((copy) => copy.account.nav.sessions);

function summarizeUserAgent(
	text: Copy["account"]["sessions"],
	ua: string | null,
): string {
	if (!ua) return text.unknownDevice;
	// よく出るブラウザ・OS を簡易抽出。完全な UA パーサは入れない。
	const browser = /Edg\//.test(ua)
		? "Edge"
		: /Chrome\//.test(ua)
			? "Chrome"
			: /Safari\//.test(ua)
				? "Safari"
				: /Firefox\//.test(ua)
					? "Firefox"
					: text.unknownBrowser;
	const os = /iPhone|iPad/.test(ua)
		? "iOS"
		: /Android/.test(ua)
			? "Android"
			: /Mac OS X/.test(ua)
				? "macOS"
				: /Windows/.test(ua)
					? "Windows"
					: /Linux/.test(ua)
						? "Linux"
						: "";
	return os ? `${browser} · ${os}` : browser;
}

export default function AccountSessionsRoute() {
	const copy = useCopy();
	const locale = useLocale();
	const text = copy.account.sessions;
	const [sessions, setSessions] = useState<SessionSummary[] | null>(null);
	const [error, setError] = useState<string | null>(null);
	const [busyId, setBusyId] = useState<string | null>(null);
	const [bulkRunning, setBulkRunning] = useState(false);

	const otherCount = sessions?.filter((s) => !s.isCurrent).length ?? 0;

	const load = useCallback(async () => {
		try {
			const res = await fetchSessions();
			setSessions(res.sessions);
		} catch (err) {
			setError(errorMessage(err));
		}
	}, []);

	useEffect(() => {
		load();
	}, [load]);

	async function onRevoke(id: string, isCurrent: boolean) {
		if (busyId) return;
		setBusyId(id);
		setError(null);
		try {
			await revokeSession(id);
			if (isCurrent) {
				window.location.href = "/signin";
				return;
			}
			await load();
		} catch (err) {
			setError(errorMessage(err));
		} finally {
			setBusyId(null);
		}
	}

	async function onRevokeOthers() {
		if (bulkRunning) return;
		if (
			!window.confirm(fill(text.logoutOthersConfirm, { count: otherCount }))
		) {
			return;
		}
		setBulkRunning(true);
		setError(null);
		try {
			await revokeOtherSessions();
			await load();
		} catch (err) {
			setError(errorMessage(err));
		} finally {
			setBulkRunning(false);
		}
	}

	return (
		<AccountPage
			title={copy.account.nav.sessions}
			error={error}
			action={
				otherCount > 0 ? (
					<AuthButton
						size="sm"
						variant="secondary"
						onClick={onRevokeOthers}
						disabled={bulkRunning}
					>
						<LogOut aria-hidden className="size-3.5" />
						{text.logoutOthers}
					</AuthButton>
				) : null
			}
		>
			{sessions == null ? (
				error ? null : (
					<Note>{copy.common.loading}</Note>
				)
			) : (
				<ul className="m-0 flex flex-col gap-2.5 p-0">
					{sessions.map((s) => (
						<li
							key={s.id}
							className="flex items-start gap-4 rounded-md border border-line bg-surface-overlay px-4 py-3.5"
						>
							<Monitor aria-hidden className="mt-1 size-4 text-brand" />
							<div className="min-w-0 flex-1">
								<div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
									<span className="text-[14px] text-fg-strong">
										{summarizeUserAgent(text, s.userAgent)}
									</span>
									{s.isCurrent ? (
										<span
											className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[10px] tracking-[0.1em] text-brand"
											style={{
												borderColor:
													"color-mix(in oklab, var(--color-brand) 32%, transparent)",
												backgroundColor:
													"color-mix(in oklab, var(--color-brand) 14%, transparent)",
											}}
										>
											{text.current}
										</span>
									) : null}
								</div>
								<div className="mt-1 flex flex-wrap gap-x-4 gap-y-0.5 font-mono text-[11px] text-fg-subtle">
									<span className="flex items-center gap-1">
										<Clock aria-hidden className="size-3" />
										{fill(text.lastSeen, {
											time: formatDateTime(locale, s.lastSeenAt ?? s.createdAt),
										})}
									</span>
									{s.ip ? <span>{s.ip}</span> : null}
								</div>
							</div>
							<AuthButton
								size="sm"
								variant="ghost"
								disabled={busyId === s.id}
								onClick={() => onRevoke(s.id, s.isCurrent)}
							>
								{copy.common.logout}
							</AuthButton>
						</li>
					))}
				</ul>
			)}
		</AccountPage>
	);
}
