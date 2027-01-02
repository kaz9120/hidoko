// ログインした人の画面の枠。ログインしていない人には、名前とログインボタンだけを見せる。

import { useInstantPress } from "app-kit";
import {
	HardDrive,
	Languages,
	LogOut,
	Menu as MenuIcon,
	NotebookPen,
	Plug,
	Search,
	UserRound,
} from "lucide-react";
import { useEffect, useState, useSyncExternalStore } from "react";
import {
	Link,
	NavLink,
	Outlet,
	PrefetchPageLinks,
	useLocation,
	useMatch,
	useNavigate,
} from "react-router";
import {
	AlertDialog,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
	Button,
	buttonVariants,
	Kbd,
	Menu,
	MenuContent,
	MenuItem,
	MenuSeparator,
	MenuTrigger,
	toast,
} from "takibi-design-system";
import markUrl from "takibi-design-system/assets/logo/mark-cream.svg?url";
import { Message } from "~/components/message";
import { SearchDialog, type ShellContext } from "~/components/search";
import {
	ApiError,
	call,
	errorText,
	preload,
	THEMES,
	useResource,
	WORKS,
	type WorkItem,
} from "~/lib/api";
import { forgetDrafts, leaveToLogin } from "~/lib/draft";
import { setLocale, useCopy, useLocale } from "~/lib/locale";
import { shortcutOf } from "../../stage/shortcuts";

const ACCOUNT_URL = "https://id.y-kaz.com/account";

export default function Shell() {
	const copy = useCopy();
	const { data, error, reload } = useResource<{ works: WorkItem[] }>(WORKS);
	const status = error instanceof ApiError ? error.status : null;
	const loginUrl = useLoginUrl();
	const justReturned = useLoginResult();
	const { pathname } = useLocation();
	// 作品の画面は、自分の帯を持ち、画面いっぱいを使う
	const isWork = useMatch("/works/:id") !== null;
	const [searching, setSearching] = useState(false);
	const ready = data !== undefined && status !== 403;
	useEffect(() => {
		if (!ready) return;
		const onKey = (e: KeyboardEvent) => {
			if (shortcutOf(e) !== "search") return;
			e.preventDefault();
			setSearching((open) => !open);
		};
		window.addEventListener("keydown", onKey);
		return () => window.removeEventListener("keydown", onKey);
	}, [ready]);
	const isShowing = useSyncExternalStore(
		onFullscreen,
		isFullscreen,
		() => false,
	);
	const context: ShellContext = { openSearch: () => setSearching(true) };

	// リンクから開いた人は、そのままログインへ送る。戻ってきたばかりなら、繰り返さない
	const toLogin = status === 401 && !data && !justReturned && pathname !== "/";
	useEffect(() => {
		if (toLogin) window.location.replace(loginUrl);
	}, [toLogin, loginUrl]);

	if (toLogin) return null;
	if (status === 403 || (status === 401 && !data)) {
		return <Welcome signedIn={status === 403} />;
	}
	if (!data) {
		return error ? (
			<Message title={errorText(copy, error)} retry={reload} />
		) : null;
	}
	return (
		<>
			{isWork ? (
				<Outlet context={context} />
			) : (
				<div className="mx-auto flex min-h-dvh max-w-5xl flex-col gap-4 px-4 pb-16 md:gap-6 md:px-6">
					<Header onSearch={context.openSearch} />
					<main className="flex flex-1 flex-col">
						<Outlet context={context} />
					</main>
				</div>
			)}
			<SearchDialog onClose={() => setSearching(false)} open={searching} />
			{/* 再生している間は、見えない所でキーを奪うので、終わるまで待つ */}
			<LoginDialog open={status === 401 && !isShowing} />
		</>
	);
}

const isFullscreen = () => document.fullscreenElement !== null;
const onFullscreen = (notify: () => void) => {
	document.addEventListener("fullscreenchange", notify);
	return () => document.removeEventListener("fullscreenchange", notify);
};

const isMac = () => /Mac|iPhone|iPad/.test(navigator.platform);

function Header({ onSearch }: { onSearch: () => void }) {
	const { site, works, themes } = useCopy();
	return (
		<header className="flex h-16 items-center gap-2 md:gap-6">
			<Link
				to="/"
				prefetch="viewport"
				className="flex shrink-0 items-center gap-2 font-semibold text-fg-strong"
			>
				<img alt="" className="size-6" src={markUrl} />
				<span className="max-md:sr-only">{site.name}</span>
			</Link>
			<nav aria-label={works.page} className="flex items-center gap-0.5">
				<Tab to="/">{works.talks}</Tab>
				<Tab to="/articles">{works.articles}</Tab>
				<Tab onPointerEnter={() => preload(THEMES)} to="/themes">
					{themes.page}
				</Tab>
			</nav>
			<div className="ml-auto flex items-center gap-1">
				<Button
					aria-label={works.search}
					className="max-md:size-9 max-md:px-0 md:min-w-48 md:justify-start md:border md:border-line-subtle md:bg-surface-sunken md:px-3"
					onClick={onSearch}
					variant="ghost"
				>
					<Search aria-hidden />
					<span className="max-md:hidden">{works.search}</span>
					<Kbd className="ml-auto max-md:hidden">
						{isMac() ? "⌘K" : "Ctrl K"}
					</Kbd>
				</Button>
				<AppMenu />
			</div>
		</header>
	);
}

interface TabProps {
	to: string;
	children: string;
	onPointerEnter?: () => void;
}

function Tab({ to, children, onPointerEnter }: TabProps) {
	const navigate = useNavigate();
	const press = useInstantPress(() => navigate(to));
	return (
		<NavLink
			className={buttonVariants({
				variant: "ghost",
				className:
					"px-2.5 aria-[current=page]:bg-brand-soft aria-[current=page]:text-brand md:px-3",
			})}
			end
			onPointerEnter={onPointerEnter}
			prefetch="viewport"
			to={to}
			{...press}
		>
			{children}
		</NavLink>
	);
}

/** ログインを始める URL。終わると、いまの画面に戻る */
function useLoginUrl() {
	const { pathname, search } = useLocation();
	return `/auth/login?${new URLSearchParams({ return_to: pathname + search })}`;
}

/** 開いている間にログインが切れたとき。画面は残し、書きかけを持ったままログインへ送る */
function LoginDialog({ open }: { open: boolean }) {
	const { expired, welcome } = useCopy();
	const loginUrl = useLoginUrl();
	return (
		<AlertDialog open={open}>
			<AlertDialogContent>
				<AlertDialogHeader>
					<AlertDialogTitle>{expired.title}</AlertDialogTitle>
					<AlertDialogDescription>{expired.lead}</AlertDialogDescription>
				</AlertDialogHeader>
				<AlertDialogFooter>
					{/* 別のタブで開くと書きかけを渡せないので、リンクにしない */}
					<Button onClick={() => leaveToLogin(loginUrl)}>
						{welcome.login}
					</Button>
				</AlertDialogFooter>
			</AlertDialogContent>
		</AlertDialog>
	);
}

/** ログインから戻ってきたときに、URL から印を外し、失敗していたら知らせる。戻ってきたばかりなら true */
function useLoginResult() {
	const { errors } = useCopy();
	const { hash, pathname, search } = useLocation();
	const navigate = useNavigate();
	const [justReturned] = useState(
		hash === "#login-failed" || hash === "#logged-in",
	);
	// biome-ignore lint/correctness/useExhaustiveDependencies: 戻ってきたときに 1 回だけ
	useEffect(() => {
		if (!justReturned) return;
		if (hash === "#login-failed") {
			toast.add({ title: errors.loginFailed, type: "danger" });
		}
		navigate(pathname + search, { replace: true });
	}, []);
	return justReturned;
}

function Welcome({ signedIn }: { signedIn: boolean }) {
	const { site, welcome, menu } = useCopy();
	const loginUrl = useLoginUrl();
	return (
		<main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-6 px-6 text-center">
			<img alt="" className="size-14" src={markUrl} />
			<h1 className="font-semibold text-3xl text-fg-strong">{site.name}</h1>
			<p className="text-balance text-fg-muted">
				{signedIn ? welcome.notMember : welcome.lead}
			</p>
			{signedIn ? (
				<Button onClick={logOut} variant="secondary">
					{menu.logout}
				</Button>
			) : (
				<a className={buttonVariants({ size: "lg" })} href={loginUrl}>
					{welcome.login}
				</a>
			)}
			<LanguageButton />
		</main>
	);
}

function LanguageButton() {
	const { common } = useCopy();
	const other = useLocale() === "ja" ? "en" : "ja";
	return (
		<Button lang={other} onClick={() => setLocale(other)} variant="ghost">
			<Languages aria-hidden />
			{common.otherLanguage}
		</Button>
	);
}

/** 読んだものを残さないように、ページごと開き直す */
async function logOut() {
	await call("POST", "/api/signout").catch(() => {});
	forgetDrafts();
	window.location.assign("/");
}

function AppMenu() {
	const { common, menu } = useCopy();
	const navigate = useNavigate();
	const other = useLocale() === "ja" ? "en" : "ja";
	return (
		<Menu
			onOpenChange={(open) => {
				if (!open) return;
				preload("/api/guides");
				preload("/api/plan");
			}}
		>
			<PrefetchPageLinks page="/guides" />
			<PrefetchPageLinks page="/connect" />
			<PrefetchPageLinks page="/plan" />
			<MenuTrigger
				aria-label={menu.open}
				className={buttonVariants({ variant: "ghost", size: "icon" })}
			>
				<MenuIcon aria-hidden />
			</MenuTrigger>
			<MenuContent align="end">
				<MenuItem onClick={() => navigate("/guides")}>
					<NotebookPen aria-hidden />
					{menu.guides}
				</MenuItem>
				<MenuItem onClick={() => navigate("/connect")}>
					<Plug aria-hidden />
					{menu.connect}
				</MenuItem>
				<MenuItem onClick={() => navigate("/plan")}>
					<HardDrive aria-hidden />
					{menu.plan}
				</MenuItem>
				<MenuSeparator />
				<MenuItem onClick={() => window.open(ACCOUNT_URL, "_blank")}>
					<UserRound aria-hidden />
					{menu.account}
				</MenuItem>
				<MenuItem lang={other} onClick={() => setLocale(other)}>
					<Languages aria-hidden />
					{common.otherLanguage}
				</MenuItem>
				<MenuItem onClick={logOut}>
					<LogOut aria-hidden />
					{menu.logout}
				</MenuItem>
			</MenuContent>
		</Menu>
	);
}
