// /account 配下の左サイドナビ。

import { NavLink } from "react-router";
import { cn } from "takibi-design-system";

const NAV = [
	{ label: "プロフィール", to: "/account" },
	{ label: "メール・パスワード", to: "/account/credentials" },
	{ label: "パスキー", to: "/account/passkeys" },
	{ label: "接続済みアプリ", to: "/account/apps" },
	{ label: "セッション", to: "/account/sessions" },
	{ label: "危険な操作", to: "/account/danger" },
] as const;

export function AccountNav() {
	return (
		<nav
			aria-label="アカウント設定"
			className="flex flex-wrap gap-0.5 md:flex-col"
		>
			{NAV.map((item) => (
				<NavLink
					key={item.label}
					to={item.to}
					end={item.to === "/account"}
					className={({ isActive }) =>
						cn(
							"rounded-md px-3 py-2 text-[13px] transition-colors",
							isActive
								? "bg-surface-overlay font-medium text-fg-strong"
								: "text-fg-muted hover:bg-surface-overlay hover:text-fg-strong",
						)
					}
				>
					{item.label}
				</NavLink>
			))}
		</nav>
	);
}
