import { Fill, fill } from "app-kit/copy";
import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { Button, buttonVariants, Link, toast } from "takibi-design-system";
import { formatTime } from "~/lib/exam";
import { useCopy, useLocale, useLocalePath } from "~/lib/locale";
import { pageMeta, SITE_URL } from "~/lib/site";
import { useHydrated } from "~/lib/store";
import { connect, pendingCount, signOut, sync, syncStore } from "~/lib/sync";

export const meta = pageMeta((copy) => copy.account);

const ACCOUNT_URL = "https://id.y-kaz.com/account";
const MCP_URL = `${SITE_URL}mcp`;

export default function AccountPage() {
	const { account } = useCopy();
	const state = syncStore.use();
	const hydrated = useHydrated();
	const connecting = useConnect();
	// 前に確かめたアカウントがあれば、待たずに見せる。違っていれば、確かめ終わったときに替わる
	if (!hydrated || (connecting && !state.owner)) {
		return (
			<Page>
				<p aria-live="polite" className="text-fg-muted text-sm">
					{account.checking}
				</p>
			</Page>
		);
	}
	return <Page>{state.owner ? <SignedIn /> : <SignedOut />}</Page>;
}

function Page({ children }: { children: React.ReactNode }) {
	const { account } = useCopy();
	return (
		<div className="flex max-w-prose flex-col items-start gap-6">
			<h1 className="font-semibold text-2xl text-fg-strong">{account.page}</h1>
			{children}
		</div>
	);
}

/** 開いたときにログインを確かめ、ログインから戻ってきたら結果を知らせる */
function useConnect() {
	const { account: text } = useCopy();
	const path = useLocalePath();
	const [connecting, setConnecting] = useState(true);
	const { hash } = useLocation();
	const navigate = useNavigate();
	// biome-ignore lint/correctness/useExhaustiveDependencies: 開いたときに 1 回だけ確かめる
	useEffect(() => {
		const result = hash.slice(1);
		if (hash) navigate(path("/account"), { replace: true });
		if (result === "login-failed") {
			toast.add({ title: text.loginFailed, description: text.loginFailedHint });
		}
		connect()
			.then((account) => {
				if (account && result === "logged-in") {
					toast.add({ title: text.loggedIn });
				}
			})
			.catch(() => {
				toast.add({
					title: text.checkFailed,
					description: text.checkFailedHint,
				});
			})
			.finally(() => setConnecting(false));
	}, []);
	return connecting;
}

const LoginButton = ({ children }: { children: string }) => (
	<a
		className={buttonVariants({ size: "lg" })}
		href={`/auth/login?lang=${useLocale()}`}
	>
		{children}
	</a>
);

function SignedOut() {
	const { account } = useCopy();
	return (
		<>
			<p className="text-base text-fg">{account.lead}</p>
			<LoginButton>{account.login}</LoginButton>
		</>
	);
}

function SignedIn() {
	const { account } = useCopy();
	const locale = useLocale();
	const state = syncStore.use();
	const [busy, setBusy] = useState(false);
	const pending = pendingCount(state);
	const run = async (action: () => Promise<void>) => {
		setBusy(true);
		await action();
		setBusy(false);
	};

	return (
		<>
			<dl className="w-full divide-y divide-line-subtle rounded-lg border border-line-subtle bg-surface-raised text-sm">
				<Row label={account.email}>
					{/* 計測ツール（Clarity）の画面の記録に、アドレスを残さない */}
					<span data-clarity-mask="true">{state.owner?.email ?? "—"}</span>
				</Row>
				<Row label={account.lastSync}>
					{state.syncedAt
						? formatTime(locale, state.syncedAt)
						: account.neverSynced}
				</Row>
				{pending > 0 && (
					<Row label={account.unsent}>
						{fill(account.unsentCount, { count: pending })}
					</Row>
				)}
			</dl>
			{state.expired ? (
				<>
					<p className="text-base text-fg">{account.expired}</p>
					<LoginButton>{account.loginAgain}</LoginButton>
				</>
			) : (
				<Button
					disabled={busy}
					onClick={() =>
						run(async () => {
							const ok = await sync();
							toast.add(
								ok
									? { title: account.synced }
									: {
											title: account.syncFailed,
											description: account.syncFailedHint,
										},
							);
						})
					}
					variant="secondary"
				>
					{account.sync}
				</Button>
			)}
			<Link external href={ACCOUNT_URL}>
				{account.settings}
			</Link>
			<AssistantGuide />
			<div className="flex flex-col items-start gap-2">
				<Button
					disabled={busy}
					onClick={() =>
						run(async () => {
							const ok = await signOut();
							toast.add(
								ok
									? { title: account.loggedOut }
									: {
											title: account.logoutFailed,
											description: account.logoutFailedHint,
										},
							);
						})
					}
					variant="ghost"
				>
					{account.logout}
				</Button>
				<p className="text-fg-muted text-sm">{account.logoutLead}</p>
			</div>
		</>
	);
}

/** 成績を読める AI アシスタントのつなぎ方 */
function AssistantGuide() {
	const { assistant } = useCopy().account;
	const copy = async () => {
		try {
			await navigator.clipboard.writeText(MCP_URL);
			toast.add({ title: assistant.copied });
		} catch {
			toast.add({
				title: assistant.copyFailed,
				description: assistant.copyFailedHint,
			});
		}
	};
	return (
		<section className="flex w-full flex-col items-start gap-3">
			<h2 className="font-semibold text-fg-strong text-lg">
				{assistant.title}
			</h2>
			<p className="text-base text-fg">{assistant.lead}</p>
			<p className="text-base text-fg">
				<Fill
					text={assistant.how}
					values={{
						settings: (
							<Link external href="https://claude.ai/customize/connectors">
								{assistant.settings}
							</Link>
						),
					}}
				/>
			</p>
			<div className="flex w-full flex-wrap items-center gap-3">
				<code className="min-w-0 break-all rounded-lg border border-line-subtle bg-surface-raised px-3 py-2 text-fg-strong text-sm">
					{MCP_URL}
				</code>
				<Button onClick={copy} variant="secondary">
					{assistant.copy}
				</Button>
			</div>
		</section>
	);
}

function Row({
	label,
	children,
}: {
	label: string;
	children: React.ReactNode;
}) {
	return (
		<div className="flex items-baseline justify-between gap-4 px-4 py-3">
			<dt className="shrink-0 text-fg-muted">{label}</dt>
			<dd className="min-w-0 break-all text-right text-fg-strong tabular-nums">
				{children}
			</dd>
		</div>
	);
}
