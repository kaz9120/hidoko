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
import { LogoMark } from "~/components/logo-mark";
import { Mark } from "~/components/mark";
import { fetchMe, type MeResponse, signout } from "~/lib/account-api";
import { ApiError } from "~/lib/auth-api";

const EMAIL_CHANGE_BANNER: Record<
	string,
	{ tone: "moss" | "rust"; text: string }
> = {
	ok: { tone: "moss", text: "メールアドレスを変更した" },
	expired: {
		tone: "rust",
		text: "確認リンクの有効期限が切れていた。やり直す",
	},
	taken: {
		tone: "rust",
		text: "そのメールは別のアカウントで使われている",
	},
	missing_token: {
		tone: "rust",
		text: "確認リンクの形式が不正",
	},
};

export function meta() {
	return [
		{ title: "アカウント" },
		{ name: "robots", content: "noindex,nofollow" },
	];
}

interface LoaderData {
	user: MeResponse["user"];
}

export async function clientLoader({
	request,
}: LoaderFunctionArgs): Promise<LoaderData> {
	try {
		const me = await fetchMe();
		return { user: me.user };
	} catch (err) {
		if (err instanceof ApiError && err.status === 401) {
			const here = new URL(request.url).pathname + new URL(request.url).search;
			throw redirect(`/signin?return_to=${encodeURIComponent(here)}`);
		}
		throw err;
	}
}

export default function AccountLayout() {
	const { user } = useLoaderData() as LoaderData;
	const navigate = useNavigate();
	const [signingOut, setSigningOut] = useState(false);
	const [searchParams] = useSearchParams();
	const emailChange = searchParams.get("email_change");
	const emailChangeBanner = emailChange
		? EMAIL_CHANGE_BANNER[emailChange]
		: null;

	async function onSignout() {
		setSigningOut(true);
		try {
			await signout();
		} catch {
			// サインアウト失敗時もとりあえず signin に戻す（cookie が残っていても
			// SPA のキャッシュは消えるので実害は小さい）。
		}
		navigate("/signin");
	}

	return (
		<main className="min-h-dvh bg-surface text-fg">
			<header className="border-b border-line px-5 py-5 md:px-8">
				<div className="mx-auto flex max-w-[1080px] items-center justify-between">
					<Link to="/account" className="flex items-center gap-3">
						<LogoMark size={26} title="アカウント" />
						<span className="font-semibold text-[15px] text-fg-strong tracking-[-0.02em]">
							アカウント
						</span>
					</Link>
					<div className="flex items-center gap-4 text-[13px]">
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
							{signingOut ? "サインアウト中…" : "サインアウト"}
						</AuthButton>
					</div>
				</div>
			</header>

			{emailChangeBanner ? (
				<div className="mx-auto max-w-[1080px] px-5 pt-6 md:px-8">
					<div
						className={`rounded-md border px-3.5 py-2.5 text-[13px] ${
							emailChangeBanner.tone === "moss"
								? "border-success/35 bg-success/14 text-success"
								: "border-danger/35 bg-danger/14 text-danger"
						}`}
					>
						{emailChangeBanner.text}
					</div>
				</div>
			) : null}

			<div className="mx-auto grid max-w-[1080px] gap-7 px-5 py-6 md:grid-cols-[220px_1fr] md:gap-10 md:px-8 md:py-10">
				<aside className="min-w-0 border-line-subtle max-md:border-b max-md:pb-3 md:border-r md:pr-6">
					<Mark className="mb-3 px-3 text-[10px] max-md:hidden">設定</Mark>
					<AccountNav />
				</aside>
				<section className="min-w-0">
					<Outlet context={{ user } satisfies AccountContext} />
				</section>
			</div>
		</main>
	);
}

export interface AccountContext {
	user: MeResponse["user"];
}
