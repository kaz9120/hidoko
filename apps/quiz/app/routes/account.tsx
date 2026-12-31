import { fill } from "app-kit/copy";
import {
	ArrowUpRightIcon,
	CheckIcon,
	CopyIcon,
	LogOutIcon,
	RefreshCwIcon,
} from "lucide-react";
import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import {
	Button,
	buttonVariants,
	InteractiveList,
	InteractiveListItem,
	Link,
	ListItemButton,
	ListItemDescription,
	ListItemText,
	ListItemTitle,
	Tooltip,
	TooltipContent,
	TooltipTrigger,
	toast,
} from "takibi-design-system";
import { formatTime } from "~/lib/exam";
import { useCopy, useLocale, useLocalePath } from "~/lib/locale";
import { pageMeta, SITE_URL } from "~/lib/site";
import { useHydrated } from "~/lib/store";
import { connect, pendingCount, signOut, sync, syncStore } from "~/lib/sync";

export const meta = pageMeta((copy) => copy.account);

const ACCOUNT_URL = "https://id.y-kaz.com/account";
const MCP_URL = `${SITE_URL}mcp`;
// ChatGPT には、値を入れて開けるリンクがない。使えるプランも変わるので、公式の手順を開く
const CHATGPT_GUIDE_URL =
	"https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt";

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

	return (
		<>
			<dl className="w-full divide-y divide-line-subtle rounded-lg border border-line-subtle bg-surface-raised text-sm">
				<Row label={account.email}>
					{/* 計測ツール（Clarity）の画面の記録に、アドレスを残さない */}
					<span data-clarity-mask="true">{state.owner?.email ?? "—"}</span>
				</Row>
				<Row label={account.lastSync}>
					<span className="flex items-center gap-1">
						{state.syncedAt
							? formatTime(locale, state.syncedAt)
							: account.neverSynced}
						{!state.expired && <SyncButton />}
					</span>
				</Row>
				{pending > 0 && (
					<Row label={account.unsent}>
						{fill(account.unsentCount, { count: pending })}
					</Row>
				)}
			</dl>
			{state.expired && (
				<>
					<p className="text-base text-fg">{account.expired}</p>
					<LoginButton>{account.loginAgain}</LoginButton>
				</>
			)}
			<Link external href={ACCOUNT_URL}>
				{account.settings}
			</Link>
			<AssistantGuide />
			<Button
				className="-ml-4"
				disabled={busy}
				onClick={async () => {
					setBusy(true);
					const ok = await signOut();
					setBusy(false);
					toast.add(
						ok
							? { title: account.loggedOut }
							: {
									title: account.logoutFailed,
									description: account.logoutFailedHint,
								},
					);
				}}
				variant="ghost"
			>
				<LogOutIcon />
				{account.logout}
			</Button>
		</>
	);
}

/** 押してうまくいったことを、アイコンをしばらくチェックに替えて知らせる */
function useDone() {
	const [doneAt, setDoneAt] = useState<number>();
	useEffect(() => {
		if (!doneAt) return;
		const timer = setTimeout(() => setDoneAt(undefined), 2000);
		return () => clearTimeout(timer);
	}, [doneAt]);
	return [doneAt !== undefined, () => setDoneAt(Date.now())] as const;
}

function SyncButton() {
	const { account } = useCopy();
	const [busy, setBusy] = useState(false);
	const [done, markDone] = useDone();
	const run = async () => {
		if (busy) return;
		setBusy(true);
		const ok = await sync();
		setBusy(false);
		if (ok) markDone();
		else {
			toast.add({
				title: account.syncFailed,
				description: account.syncFailedHint,
			});
		}
	};
	return (
		<>
			<Tooltip>
				<TooltipTrigger
					render={
						<Button
							aria-label={account.sync}
							// 行の高さを変えずに、指で押せる広さ（44px）にする
							className="-my-2 -mr-2.5 after:absolute after:-inset-1"
							onClick={run}
							size="icon"
							variant="ghost"
						/>
					}
				>
					{done ? (
						<CheckIcon className="text-success" />
					) : (
						<RefreshCwIcon
							className={busy ? "motion-safe:animate-spin" : undefined}
						/>
					)}
				</TooltipTrigger>
				<TooltipContent>{account.sync}</TooltipContent>
			</Tooltip>
			<span className="sr-only" role="status">
				{done && account.synced}
			</span>
		</>
	);
}

/** 成績を読める AI アシスタントのつなぎ方。どの AI からも、同じ URL でつなぐ */
function AssistantGuide() {
	const { account, site } = useCopy();
	const { assistant } = account;
	const [copied, markCopied] = useDone();
	const copy = async () => {
		try {
			await navigator.clipboard.writeText(MCP_URL);
			markCopied();
		} catch {
			// 手で写せるように、URL を出す
			toast.add({ title: assistant.copyFailed, description: MCP_URL });
		}
	};
	// 名前と URL が入った状態で、追加の画面を開く
	const claude = `https://claude.ai/customize/connectors?modal=add-custom-connector&connectorName=${encodeURIComponent(site.name)}&connectorUrl=${encodeURIComponent(MCP_URL)}`;
	return (
		<section className="flex w-full flex-col gap-3">
			<h2 className="font-semibold text-fg-strong text-lg">
				{assistant.title}
			</h2>
			<InteractiveList>
				<AssistantLink href={claude}>Claude</AssistantLink>
				<AssistantLink href={CHATGPT_GUIDE_URL}>ChatGPT</AssistantLink>
				<InteractiveListItem>
					<ListItemButton onClick={copy}>
						<ListItemText>
							<ListItemTitle>{assistant.url}</ListItemTitle>
							<ListItemDescription>{MCP_URL}</ListItemDescription>
						</ListItemText>
						{copied ? (
							<CheckIcon className="ml-auto size-4 shrink-0 text-success" />
						) : (
							<CopyIcon className="ml-auto size-4 shrink-0 text-fg-muted" />
						)}
					</ListItemButton>
				</InteractiveListItem>
			</InteractiveList>
			<span className="sr-only" role="status">
				{copied && assistant.copied}
			</span>
		</section>
	);
}

function AssistantLink({ href, children }: { href: string; children: string }) {
	return (
		<InteractiveListItem>
			<ListItemButton
				render={<a href={href} rel="noreferrer" target="_blank" />}
			>
				<ListItemTitle>{children}</ListItemTitle>
				<ArrowUpRightIcon className="ml-auto size-4 shrink-0 text-fg-muted" />
			</ListItemButton>
		</InteractiveListItem>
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
		<div className="flex items-center justify-between gap-4 px-4 py-3">
			<dt className="shrink-0 text-fg-muted">{label}</dt>
			<dd className="min-w-0 break-all text-right text-fg-strong tabular-nums">
				{children}
			</dd>
		</div>
	);
}
