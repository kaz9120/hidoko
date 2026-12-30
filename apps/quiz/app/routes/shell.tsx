import {
	ChartColumnIcon,
	DumbbellIcon,
	HouseIcon,
	RotateCcwIcon,
	TargetIcon,
} from "lucide-react";
import { Link, NavLink, Outlet } from "react-router";
import { AccountLink } from "~/components/account-link";
import { ThemeToggle } from "~/components/theme-toggle";
import { SITE_NAME } from "~/lib/site";
import packageJson from "../../package.json";

const TABS = [
	{ to: "/", label: "ホーム", icon: HouseIcon },
	{ to: "/goal", label: "目標", icon: TargetIcon },
	{ to: "/train", label: "練習", icon: DumbbellIcon },
	{ to: "/review", label: "復習", icon: RotateCcwIcon },
	{ to: "/stats", label: "分析", icon: ChartColumnIcon },
];

/** 画面下のタブと、上の見出しを持つ共通の枠。出題中の画面では使わない */
export default function Shell() {
	return (
		<div className="flex min-h-dvh flex-col bg-surface text-fg">
			<header className="mx-auto flex h-14 w-full max-w-narrow items-center px-4">
				<Link className="font-semibold text-base text-fg-strong" to="/">
					{SITE_NAME}
				</Link>
				<div className="ml-auto flex items-center gap-1">
					<AccountLink />
					<ThemeToggle />
				</div>
			</header>
			<main className="mx-auto w-full max-w-narrow flex-1 px-4 pt-2 pb-10">
				<Outlet />
			</main>
			<footer className="mx-auto flex w-full max-w-narrow flex-wrap gap-x-4 gap-y-1 px-4 pb-[calc(5.5rem+env(safe-area-inset-bottom))] text-fg-muted text-xs">
				<Link className="underline underline-offset-4" to="/about">
					このアプリについて
				</Link>
				<a
					className="underline underline-offset-4"
					href="https://y-kaz.com/"
					rel="noreferrer"
					target="_blank"
				>
					y-kaz.com
				</a>
				<span>v{packageJson.version}</span>
			</footer>
			<nav
				aria-label="メイン"
				className="fixed inset-x-0 bottom-0 z-10 border-line-subtle border-t bg-surface-raised pb-[env(safe-area-inset-bottom)]"
			>
				<ul className="mx-auto flex max-w-narrow">
					{TABS.map(({ to, label, icon: Icon }) => (
						<li className="flex-1" key={to}>
							<NavLink
								className="flex h-16 flex-col items-center justify-center gap-1 text-fg-muted text-xs focus-visible:outline-2 focus-visible:outline-focus aria-[current=page]:font-semibold aria-[current=page]:text-brand"
								end
								to={to}
							>
								<Icon aria-hidden="true" className="size-5" />
								{label}
							</NavLink>
						</li>
					))}
				</ul>
			</nav>
		</div>
	);
}
