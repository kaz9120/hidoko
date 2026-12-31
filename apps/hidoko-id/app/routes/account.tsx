// /account 配下のレイアウトルート。左サイドナビ + コンテンツ（Outlet）の 2 column。
// 認証ガード: clientLoader で /api/me を叩き、未認証なら /signin?return_to=… に飛ばす。

import { LogOut } from "lucide-react";
import { useState } from "react";
import {
	Link,
	type LoaderFunctionArgs,
	Outlet,
	redirect,
	useLoaderData,
	useNavigate,
	useSearchParams,
} from "react-router";
import { AccountNav } from "~/components/account-nav";
import { AuthButton } from "~/components/auth-button";
import { LocaleSwitch } from "~/components/locale-switch";
import { LogoMark } from "~/components/logo-mark";
import { fetchMe, type MeResponse, signout } from "~/lib/account-api";
import { ApiError } from "~/lib/auth-api";
import { useCopy } from "~/lib/locale";
import { pageMeta } from "~/lib/page-meta";

export const meta = () => pageMeta();

type LoaderData = Pick<MeResponse, "user" | "login">;

export async function clientLoader({
	request,
}: LoaderFunctionArgs): Promise<LoaderData> {
	try {
		const me = await fetchMe();
		return { user: me.user, login: me.login };
	} catch (err) {
		if (err instanceof ApiError && err.status === 401) {
			const here = new URL(request.url).pathname + new URL(request.url).search;
			throw redirect(`/signin?return_to=${encodeURIComponent(here)}`);
		}
		throw err;
	}
}

export default function AccountLayout() {
	const copy = useCopy();
	const { user, login } = useLoaderData() as LoaderData;
	const navigate = useNavigate();
	const [signingOut, setSigningOut] = useState(false);
	const [searchParams] = useSearchParams();
	const emailChange = searchParams.get("email_change");
	// Worker の /verify-email-change が、結果を付けて戻してくる。
	const changed = emailChange === "ok";

	async function onSignout() {
		setSigningOut(true);
		try {
			await signout();
		} catch {
			// ログアウト失敗時もとりあえず signin に戻す（cookie が残っていても
			// SPA のキャッシュは消えるので実害は小さい）。
		}
		navigate("/signin");
	}

	return (
		<main className="min-h-dvh bg-surface text-fg">
			<header className="border-b border-line px-5 py-5 md:px-8">
				<div className="mx-auto flex max-w-[1080px] items-center justify-between">
					<Link to="/account" className="flex items-center gap-3">
						<LogoMark size={26} title={copy.common.site} />
						<span className="font-semibold text-[15px] text-fg-strong tracking-[-0.02em]">
							{copy.common.site}
						</span>
					</Link>
					<div className="flex items-center gap-4 text-[13px]">
						<LocaleSwitch />
						<span className="font-mono text-[12px] text-fg-subtle max-md:hidden">
							{user.email}
						</span>
						<AuthButton
							size="sm"
							variant="ghost"
							disabled={signingOut}
							onClick={onSignout}
						>
							<LogOut aria-hidden className="size-3.5" />
							{copy.common.logout}
						</AuthButton>
					</div>
				</div>
			</header>

			{emailChange ? (
				<div className="mx-auto max-w-[1080px] px-5 pt-6 md:px-8">
					<div
						className={`rounded-md border px-3.5 py-2.5 text-[13px] ${
							changed
								? "border-success/35 bg-success/14 text-success"
								: "border-danger/35 bg-danger/14 text-danger"
						}`}
					>
						{changed
							? copy.account.email.changed
							: emailChange === "taken"
								? copy.errors.email_taken
								: copy.errors.token_expired}
					</div>
				</div>
			) : null}

			<div className="mx-auto grid max-w-[1080px] gap-7 px-5 py-6 md:grid-cols-[220px_1fr] md:gap-10 md:px-8 md:py-10">
				<aside className="min-w-0 border-line-subtle max-md:border-b max-md:pb-3 md:border-r md:pr-6">
					<AccountNav />
				</aside>
				<section className="min-w-0">
					<Outlet context={{ user, login } satisfies AccountContext} />
				</section>
			</div>
		</main>
	);
}

export type AccountContext = LoaderData;
