import { useInstantPress } from "app-kit";
import { basePath, localePath } from "app-kit/locale";
import {
	ChartColumnIcon,
	DumbbellIcon,
	HouseIcon,
	LanguagesIcon,
	RotateCcwIcon,
} from "lucide-react";
import type { ComponentProps } from "react";
import { Link, Outlet, useLocation, useNavigate } from "react-router";
import { buttonVariants } from "takibi-design-system";
import { AccountLink } from "~/components/account-link";
import { NamedIcon } from "~/components/named-icon";
import { ThemeToggle } from "~/components/theme-toggle";
import { useCopy, useLocale, useLocalePath } from "~/lib/locale";
import packageJson from "../../package.json";

const TABS = [
	{ to: "/", label: "home", icon: HouseIcon },
	{ to: "/train", label: "practice", icon: DumbbellIcon },
	{ to: "/review", label: "review", icon: RotateCcwIcon },
	{ to: "/stats", label: "stats", icon: ChartColumnIcon },
] as const;

/** スクロールせずに 1 画面に収める画面。下のリンク集を出さず、高さをすべて中身に使う */
const ONE_SCREEN = ["/", "/train"];

/** 画面下のタブと、上の見出しを持つ共通の枠。出題中の画面では使わない */
export default function Shell() {
	const copy = useCopy();
	const path = useLocalePath();
	// 静的な HTML で開くと末尾に / が付き、アプリの中で移ると付かない
	const current = basePath(useLocation().pathname).replace(/(.)\/$/, "$1");
	const oneScreen = ONE_SCREEN.includes(current);
	return (
		<div className="isolate flex min-h-dvh flex-col overflow-x-clip bg-surface text-fg">
			<header className="mx-auto flex h-14 w-full max-w-narrow items-center px-4">
				<Link className="font-semibold text-base text-fg-strong" to={path("/")}>
					{copy.site.name}
				</Link>
				<div className="ml-auto flex items-center gap-1">
					<LanguageLink />
					<AccountLink />
					<ThemeToggle />
				</div>
			</header>
			<main
				className={`mx-auto flex w-full max-w-narrow flex-1 flex-col px-4 pt-2 ${
					oneScreen ? "pb-[calc(4rem+env(safe-area-inset-bottom))]" : "pb-10"
				}`}
			>
				<Outlet />
			</main>
			{!oneScreen && (
				<footer className="mx-auto flex w-full max-w-narrow flex-wrap gap-x-4 gap-y-1 px-4 pb-[calc(5.5rem+env(safe-area-inset-bottom))] text-fg-muted text-xs">
					<Link
						className="underline underline-offset-4"
						prefetch="viewport"
						to={path("/about")}
					>
						{copy.shell.about}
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
			)}
			<nav
				aria-label={copy.shell.nav}
				className="fixed inset-x-0 bottom-0 z-10 bg-surface pb-[env(safe-area-inset-bottom)]"
			>
				<ul className="mx-auto flex max-w-narrow">
					{TABS.map(({ to, label, icon: Icon }) => (
						<li className="flex-1" key={to}>
							<TabLink
								aria-current={to === current ? "page" : undefined}
								className="flex h-16 flex-col items-center justify-center gap-1 text-fg-muted text-xs focus-visible:outline-2 focus-visible:outline-focus aria-[current=page]:font-semibold aria-[current=page]:text-brand"
								to={path(to)}
							>
								<Icon aria-hidden="true" className="size-5" />
								{copy.shell[label]}
							</TabLink>
						</li>
					))}
				</ul>
			</nav>
		</div>
	);
}

function TabLink(props: ComponentProps<typeof Link>) {
	const navigate = useNavigate();
	const press = useInstantPress(() => navigate(props.to));
	return <Link {...props} {...press} draggable={false} prefetch="viewport" />;
}

/** 同じページを、もう一方の言語で開く */
function LanguageLink() {
	const { pathname, search, hash } = useLocation();
	const copy = useCopy();
	const other = useLocale() === "ja" ? "en" : "ja";
	return (
		<NamedIcon label={copy.shell.otherLanguage}>
			<Link
				className={buttonVariants({ variant: "ghost", size: "icon" })}
				hrefLang={other}
				lang={other}
				to={{ pathname: localePath(other, basePath(pathname)), search, hash }}
			>
				<LanguagesIcon />
			</Link>
		</NamedIcon>
	);
}
