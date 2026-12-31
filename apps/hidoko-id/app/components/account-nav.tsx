// /account 配下の左サイドナビ。

import { NavLink } from "react-router";
import { cn } from "takibi-design-system";
import { copy } from "~/copy";

const NAV = [
	{ label: copy.account.nav.profile, to: "/account" },
	{ label: copy.account.nav.credentials, to: "/account/credentials" },
	{ label: copy.account.nav.passkeys, to: "/account/passkeys" },
	{ label: copy.account.nav.apps, to: "/account/apps" },
	{ label: copy.account.nav.sessions, to: "/account/sessions" },
	{ label: copy.account.nav.delete, to: "/account/danger" },
] as const;

export function AccountNav() {
	return (
		<nav
			aria-label={copy.account.nav.label}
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
