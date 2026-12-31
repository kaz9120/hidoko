// /oauth/authorize — 作者以外のアプリ（MCP クライアントなど）をつなぐ前の同意画面。
// クライアントの名前は相手が決めた文字列なので、確かめられるドメインと戻り先を必ず添える。

import { fill } from "app-kit/copy";
import { Check, TriangleAlert } from "lucide-react";
import { Fragment, useEffect, useRef, useState } from "react";
import { AuthButton } from "~/components/auth-button";
import { AuthPage, Lead, PageTitle } from "~/components/auth-page";
import {
	ApiError,
	beginConsent,
	type Consent,
	decideConsent,
	errorMessage,
} from "~/lib/auth-api";
import { currentCopy, useCopy } from "~/lib/locale";
import { pageMeta } from "~/lib/page-meta";
import { permissions } from "~/lib/permissions";

export const meta = () => pageMeta((copy) => copy.authorize.page);

export default function OAuthAuthorizeRoute() {
	const copy = useCopy();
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
				setError(failure(err));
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
			setError(failure(err));
		}
	}

	return (
		<AuthPage className="max-w-[420px]">
			{error ? (
				<div role="alert">
					<PageTitle>{copy.authorize.failed}</PageTitle>
					<Lead>{error}</Lead>
				</div>
			) : consent ? (
				<ConsentForm
					consent={consent}
					submitting={submitting}
					onDecide={decide}
				/>
			) : (
				<p className="text-center text-[13px] text-fg-subtle">
					{copy.common.loading}
				</p>
			)}
		</AuthPage>
	);
}

function failure(err: unknown): string {
	return errorMessage(err, currentCopy().authorize.failedReason);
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
	const copy = useCopy();
	const text = copy.authorize;
	const details = [
		[text.account, consent.account.email],
		[text.provider, consent.clientDomain],
		[text.redirect, consent.redirectHost],
	];
	return (
		<>
			<PageTitle className="mb-6">
				{fill(text.title, { client: consent.clientName })}
			</PageTitle>

			<section className="mb-5 rounded-md border border-line bg-surface-raised p-4">
				<h2 className="m-0 mb-3 font-medium text-[13px] text-fg-muted">
					{text.permissions}
				</h2>
				<ul className="m-0 flex flex-col gap-2.5 p-0">
					{permissions(copy, consent).map((label) => (
						<li
							key={label}
							className="flex items-start gap-2.5 text-[14px] text-fg"
						>
							<Check
								aria-hidden
								className="mt-0.5 size-4 shrink-0 text-brand"
							/>
							{label}
						</li>
					))}
				</ul>
			</section>

			<dl className="m-0 mb-5 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-[12px]">
				{details.map(([label, value]) =>
					value ? (
						<Fragment key={label}>
							<dt className="text-fg-subtle">{label}</dt>
							<dd className="m-0 break-all text-fg-strong">{value}</dd>
						</Fragment>
					) : null,
				)}
			</dl>

			{consent.redirectIsLoopback ? (
				<p className="mb-5 flex items-start gap-2.5 rounded-md border border-danger/35 bg-danger/14 px-3.5 py-2.5 text-[13px] text-fg leading-[1.7]">
					<TriangleAlert
						aria-hidden
						className="mt-1 size-4 shrink-0 text-danger"
					/>
					{text.loopback}
				</p>
			) : null}

			<div className="grid grid-cols-2 gap-3">
				<AuthButton
					size="lg"
					disabled={submitting}
					onClick={() => onDecide(false)}
				>
					{text.cancel}
				</AuthButton>
				<AuthButton
					size="lg"
					variant="primary"
					disabled={submitting}
					onClick={() => onDecide(true)}
				>
					{text.approve}
				</AuthButton>
			</div>
			<p className="mt-4 text-[12px] text-fg-subtle">{text.revocable}</p>
		</>
	);
}
