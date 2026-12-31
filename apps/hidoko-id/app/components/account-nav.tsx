// /account 配下の左サイドナビ。

import { NavLink } from "react-router";
import { cn } from "takibi-design-system";
import { useCopy } from "~/lib/locale";

const NAV = [
	{ page: "profile", to: "/account" },
	{ page: "credentials", to: "/account/credentials" },
	{ page: "passkeys", to: "/account/passkeys" },
	{ page: "apps", to: "/account/apps" },
	{ page: "sessions", to: "/account/sessions" },
	{ page: "delete", to: "/account/danger" },
] as const;

export function AccountNav() {
	const copy = useCopy();
	return (
		<nav
			aria-label={copy.account.nav.label}
			className="flex flex-wrap gap-0.5 md:flex-col"
		>
			{NAV.map((item) => (
				<NavLink
					key={item.page}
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
					{copy.account.nav[item.page]}
				</NavLink>
			))}
		</nav>
	);
}
