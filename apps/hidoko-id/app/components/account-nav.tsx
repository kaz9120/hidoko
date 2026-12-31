// /account 配下の左サイドナビ。

import { useInstantPress } from "app-kit";
import { Link, useLocation, useNavigate } from "react-router";
import { cn } from "takibi-design-system";
import { useCopy } from "~/lib/locale";

const NAV = [
	{ page: "profile", to: "/account" },
	{ page: "credentials", to: "/account/credentials" },
	{ page: "apps", to: "/account/apps" },
	{ page: "sessions", to: "/account/sessions" },
	{ page: "delete", to: "/account/danger" },
] as const;

/** 開いている画面。日本語の HTML は /ja の下で作るので、それを除いて比べる。 */
export function useAccountPage() {
	const path = useLocation().pathname.replace(/^\/ja(?=\/)|\/$/g, "");
	return NAV.find((item) => item.to === path)?.page;
}

export function AccountNav() {
	const copy = useCopy();
	const current = useAccountPage();
	return (
		<nav
			aria-label={copy.account.nav.label}
			className="flex flex-wrap gap-0.5 md:flex-col"
		>
			{NAV.map((item) => (
				<NavItem key={item.page} to={item.to} current={item.page === current}>
					{copy.account.nav[item.page]}
				</NavItem>
			))}
		</nav>
	);
}

function NavItem({
	to,
	current,
	children,
}: {
	to: string;
	current: boolean;
	children: string;
}) {
	const navigate = useNavigate();
	const press = useInstantPress(() => navigate(to));
	return (
		<Link
			{...press}
			prefetch="viewport"
			draggable={false}
			to={to}
			aria-current={current ? "page" : undefined}
			className={cn(
				"rounded-md px-3 py-2 text-[13px]",
				current
					? "bg-surface-overlay font-medium text-fg-strong"
					: "text-fg-muted hover:bg-surface-overlay hover:text-fg-strong",
			)}
		>
			{children}
		</Link>
	);
}
