// /oauth/authorize — 作者以外のアプリ（MCP クライアントなど）をつなぐ前の同意画面。
// クライアントの名前は相手が決めた文字列なので、確かめられるドメインと戻り先を必ず添える。

import { Check, TriangleAlert } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { AuthButton } from "~/components/auth-button";
import { LogoMark } from "~/components/logo-mark";
import { Mark } from "~/components/mark";
import {
	ApiError,
	beginConsent,
	type Consent,
	decideConsent,
} from "~/lib/auth-api";
import { describeScope } from "~/lib/scopes";

export function meta() {
	return [
		{ title: "アプリの接続｜アカウント" },
		{ name: "robots", content: "noindex,nofollow" },
	];
}

export default function OAuthAuthorizeRoute() {
	const [consent, setConsent] = useState<Consent | null>(null);
	const [error, setError] = useState<string | null>(null);
	const [submitting, setSubmitting] = useState(false);
	const started = useRef(false);

	useEffect(() => {
		if (started.current) return;
		started.current = true;
		beginConsent(window.location.search.slice(1))
			.then((res) => {
				if (res.redirectTo) window.location.replace(res.redirectTo);
				else if (res.consent) setConsent(res.consent);
			})
			.catch((err) => {
				if (err instanceof ApiError && err.status === 401) {
					// サインインが切れていた。読み直すと Worker がサインインへ送る。
					window.location.reload();
					return;
				}
				setError(
					err instanceof ApiError ? err.message : "接続を始められなかった",
				);
			});
	}, []);

	async function decide(approve: boolean) {
		if (!consent) return;
		setSubmitting(true);
		try {
			const { redirectTo } = await decideConsent({
				handle: consent.handle,
				accountId: consent.account.id,
				approve,
			});
			window.location.replace(redirectTo);
		} catch (err) {
			setConsent(null);
			setError(err instanceof ApiError ? err.message : "接続できなかった");
		}
	}

	return (
		<main className="relative grid min-h-dvh place-items-center bg-surface px-6 py-20 text-fg">
			<div className="absolute inset-x-6 top-6 flex items-center">
				<LogoMark size={22} title="アカウント" />
			</div>
			<div className="w-full max-w-[420px]">
				{error ? (
					<>
						<Mark tone="ember">接続を中止</Mark>
						<h1 className="mt-2 mb-3 font-medium text-[22px] text-fg-strong">
							つなげなかった
						</h1>
						<p
							role="alert"
							className="text-[13px] text-fg-muted leading-[1.75]"
						>
							{error}。接続元のアプリに戻って、もう一度始める
						</p>
					</>
				) : consent ? (
					<ConsentForm
						consent={consent}
						submitting={submitting}
						onDecide={decide}
					/>
				) : (
					<p className="text-center text-[13px] text-fg-subtle">確認中…</p>
				)}
			</div>
		</main>
	);
}

function ConsentForm({
	consent,
	submitting,
	onDecide,
}: {
	consent: Consent;
	submitting: boolean;
	onDecide: (approve: boolean) => void;
}) {
	return (
		<>
			<Mark tone="ember">アプリの接続</Mark>
			<h1 className="mt-2 mb-3 break-words font-medium text-[22px] text-fg-strong leading-[1.5]">
				{consent.clientName} をつなぐ
			</h1>
			<p className="mb-6 break-all text-[13px] text-fg-muted leading-[1.75]">
				{consent.account.email} のアカウントで、次のことを許可する
			</p>

			<ul className="m-0 mb-5 flex flex-col gap-2.5 rounded-md border border-line bg-surface-raised p-4">
				{[
					`${consent.appName}を、代わりに使う`,
					...consent.scopes.map(describeScope),
				].map((label) => (
					<li
						key={label}
						className="flex items-start gap-2.5 text-[13px] text-fg"
					>
						<Check aria-hidden className="mt-0.5 size-4 shrink-0 text-brand" />
						{label}
					</li>
				))}
			</ul>

			<dl className="m-0 mb-5 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-[12px]">
				{consent.clientDomain ? (
					<>
						<dt className="text-fg-subtle">提供元</dt>
						<dd className="m-0 break-all font-mono text-fg-strong">
							{consent.clientDomain}
						</dd>
					</>
				) : null}
				<dt className="text-fg-subtle">戻り先</dt>
				<dd className="m-0 break-all font-mono text-fg-strong">
					{consent.redirectHost}
				</dd>
			</dl>

			{consent.redirectIsLoopback ? (
				<p className="mb-5 flex items-start gap-2.5 rounded-md border border-danger/35 bg-danger/14 px-3.5 py-2.5 text-[13px] text-fg leading-[1.7]">
					<TriangleAlert
						aria-hidden
						className="mt-1 size-4 shrink-0 text-danger"
					/>
					この端末で動いているアプリにつながる。いま自分で接続を始めた場合だけ許可する
				</p>
			) : null}

			<div className="grid grid-cols-2 gap-3">
				<AuthButton
					size="lg"
					disabled={submitting}
					onClick={() => onDecide(false)}
				>
					拒否する
				</AuthButton>
				<AuthButton
					size="lg"
					variant="primary"
					disabled={submitting}
					onClick={() => onDecide(true)}
				>
					許可する
				</AuthButton>
			</div>
			<p className="mt-4 text-[12px] text-fg-subtle leading-[1.7]">
				許可はアカウント設定の「接続済みアプリ」からいつでも取り消せる
			</p>
		</>
	);
}
