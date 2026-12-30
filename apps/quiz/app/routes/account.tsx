import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { Button, buttonVariants, Link, toast } from "takibi-design-system";
import { pageMeta, SITE_URL } from "~/lib/site";
import { useHydrated } from "~/lib/store";
import { connect, pendingCount, signOut, sync, syncStore } from "~/lib/sync";

export const meta = () =>
	pageMeta(
		"アカウント",
		"ログインすると、成績と復習の予定をほかの端末でも使えます。",
	);

const ACCOUNT_URL = "https://id.y-kaz.com/account";
const MCP_URL = `${SITE_URL}mcp`;

export default function AccountPage() {
	const state = syncStore.use();
	const hydrated = useHydrated();
	const connecting = useConnect();
	if (!hydrated || connecting) {
		return (
			<Page>
				<p aria-live="polite" className="text-fg-muted text-sm">
					確かめています…
				</p>
			</Page>
		);
	}
	return <Page>{state.owner ? <SignedIn /> : <SignedOut />}</Page>;
}

function Page({ children }: { children: React.ReactNode }) {
	return (
		<div className="flex max-w-prose flex-col items-start gap-6">
			<h1 className="font-semibold text-2xl text-fg-strong">アカウント</h1>
			{children}
		</div>
	);
}

/** 開いたときにログインを確かめ、ログインから戻ってきたら結果を知らせる */
function useConnect() {
	const [connecting, setConnecting] = useState(true);
	const { hash } = useLocation();
	const navigate = useNavigate();
	// biome-ignore lint/correctness/useExhaustiveDependencies: 開いたときに 1 回だけ確かめる
	useEffect(() => {
		const result = hash.slice(1);
		if (hash) navigate("/account", { replace: true });
		if (result === "login-failed") {
			toast.add({
				title: "ログインできませんでした",
				description: "もう一度「ログインする」を押してください",
			});
		}
		connect()
			.then((account) => {
				if (account && result === "logged-in") {
					toast.add({ title: "ログインしました" });
				}
			})
			.catch(() => {
				toast.add({
					title: "ログインの状態を確かめられませんでした",
					description: "通信を確かめて、開き直してください",
				});
			})
			.finally(() => setConnecting(false));
	}, []);
	return connecting;
}

const LoginButton = ({ children }: { children: string }) => (
	<a className={buttonVariants({ size: "lg" })} href="/auth/login">
		{children}
	</a>
);

function SignedOut() {
	return (
		<>
			<p className="text-base text-fg">
				ログインすると、成績、目標、復習の予定、あとで見る問題を、ほかの端末でも続きから使えます。この端末にある成績は、アカウントの成績に足します。
			</p>
			<LoginButton>ログインする</LoginButton>
			<p className="text-fg-muted text-sm">
				ログインしなくても、すべての問題を解けます。その場合、成績はこの端末の中だけに残ります。
			</p>
		</>
	);
}

function SignedIn() {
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
				<Row label="メール">
					{/* 計測ツール（Clarity）の画面の記録に、アドレスを残さない */}
					<span data-clarity-mask="true">{state.owner?.email ?? "—"}</span>
				</Row>
				<Row label="最後の同期">
					{state.syncedAt ? formatTime(state.syncedAt) : "まだしていません"}
				</Row>
				{pending > 0 && <Row label="まだ送っていない記録">{pending}件</Row>}
			</dl>
			{state.expired ? (
				<>
					<p className="text-base text-fg">
						ログインの期限が切れています。もう一度ログインすると、この端末で解いた分も同期します。
					</p>
					<LoginButton>もう一度ログインする</LoginButton>
				</>
			) : (
				<Button
					disabled={busy}
					onClick={() =>
						run(async () => {
							const ok = await sync();
							toast.add(
								ok
									? { title: "同期しました" }
									: {
											title: "同期できませんでした",
											description:
												"記録はこの端末に残っています。通信を確かめて、もう一度押してください",
										},
							);
						})
					}
					variant="secondary"
				>
					いま同期する
				</Button>
			)}
			<Link external href={ACCOUNT_URL}>
				メールやパスワードを変える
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
									? { title: "ログアウトしました" }
									: {
											title: "ログアウトできませんでした",
											description:
												"まだ送っていない記録があるか、通信ができません。同期してから、もう一度押してください",
										},
							);
						})
					}
					variant="ghost"
				>
					ログアウトする
				</Button>
				<p className="text-fg-muted text-sm">
					ログアウトすると、この端末から成績が消えます。アカウントには残るので、もう一度ログインすれば戻ります。
				</p>
			</div>
		</>
	);
}

/** 成績を読める AI アシスタントのつなぎ方 */
function AssistantGuide() {
	const copy = async () => {
		try {
			await navigator.clipboard.writeText(MCP_URL);
			toast.add({ title: "URLをコピーしました" });
		} catch {
			toast.add({
				title: "コピーできませんでした",
				description: "URLを長押しするか、選んでコピーしてください",
			});
		}
	};
	return (
		<section className="flex w-full flex-col items-start gap-3">
			<h2 className="font-semibold text-fg-strong text-lg">
				AIに学習の相談をする
			</h2>
			<p className="text-base text-fg">
				Claudeなどのアシスタントをつなぐと、苦手な分野、正答率の推移、予想得点、復習のたまり具合を見ながら、次に何を勉強するか相談できます。アシスタントは成績を読むだけで、書き換えません。
			</p>
			<p className="text-base text-fg">
				Claudeでは、
				<Link external href="https://claude.ai/customize/connectors">
					コネクタの設定
				</Link>
				からカスタムコネクタを追加し、次のURLを入れます。
			</p>
			<div className="flex w-full flex-wrap items-center gap-3">
				<code className="min-w-0 break-all rounded-lg border border-line-subtle bg-surface-raised px-3 py-2 text-fg-strong text-sm">
					{MCP_URL}
				</code>
				<Button onClick={copy} variant="secondary">
					URLをコピー
				</Button>
			</div>
			<p className="text-fg-muted text-sm">
				「苦手な分野を分析して」「今週は何を勉強すればいい？」のように聞けます。
			</p>
		</section>
	);
}

const formatTime = (time: number) =>
	new Intl.DateTimeFormat("ja-JP", {
		month: "numeric",
		day: "numeric",
		hour: "2-digit",
		minute: "2-digit",
	}).format(time);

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
