// ログインした人の画面の枠。ログインしていない人には、名前とログインボタンだけを見せる。

import {
	HardDrive,
	Languages,
	LogOut,
	Menu as MenuIcon,
	NotebookPen,
	Palette,
	Plug,
	UserRound,
} from "lucide-react";
import { useEffect, useState } from "react";
import {
	Link,
	Outlet,
	PrefetchPageLinks,
	useLocation,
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
	Menu,
	MenuContent,
	MenuItem,
	MenuSeparator,
	MenuTrigger,
	toast,
} from "takibi-design-system";
import markUrl from "takibi-design-system/assets/logo/mark-cream.svg?url";
import { Message } from "~/components/message";
import {
	ApiError,
	call,
	errorText,
	preload,
	THEMES,
	useResource,
	type WorkItem,
} from "~/lib/api";
import { leaveToLogin } from "~/lib/draft";
import { setLocale, useCopy, useLocale } from "~/lib/locale";

const ACCOUNT_URL = "https://id.y-kaz.com/account";

export const WORKS = "/api/works";

export default function Shell() {
	const copy = useCopy();
	const { data, error, reload } = useResource<{ works: WorkItem[] }>(WORKS);
	const status = error instanceof ApiError ? error.status : null;
	const loginUrl = useLoginUrl();
	const justReturned = useLoginResult();
	const { pathname } = useLocation();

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
		<div className="mx-auto flex min-h-dvh max-w-4xl flex-col gap-6 px-4 pt-4 pb-16 md:px-6">
			<header className="flex items-center justify-between">
				<Link
					to="/"
					prefetch="viewport"
					className="flex items-center gap-2 font-semibold text-fg-strong"
				>
					<img alt="" className="size-6" src={markUrl} />
					{copy.site.name}
				</Link>
				<AppMenu />
			</header>
			<main className="flex flex-1 flex-col">
				<Outlet />
			</main>
			<LoginDialog open={status === 401} />
		</div>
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
				preload(THEMES);
				preload("/api/guides");
				preload("/api/plan");
			}}
		>
			<PrefetchPageLinks page="/themes" />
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
				<MenuItem onClick={() => navigate("/themes")}>
					<Palette aria-hidden />
					{menu.themes}
				</MenuItem>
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
