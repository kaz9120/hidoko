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
import { useEffect } from "react";
import {
	Link,
	Outlet,
	PrefetchPageLinks,
	useLocation,
	useNavigate,
} from "react-router";
import {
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
import { setLocale, useCopy, useLocale } from "~/lib/locale";

const ACCOUNT_URL = "https://id.y-kaz.com/account";
/** ログインの前に開こうとしていたページ */
const RETURN_KEY = "hidoko-hokuchi:return";

export const WORKS = "/api/works";

export default function Shell() {
	const copy = useCopy();
	const { data, error, reload } = useResource<{ works: WorkItem[] }>(WORKS);
	const status = error instanceof ApiError ? error.status : null;
	useLoginResult();

	if (status === 401 || status === 403) {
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
		</div>
	);
}

/** ログインから戻ってきたときに、開こうとしていたページへ送るか、失敗を知らせる */
function useLoginResult() {
	const { errors } = useCopy();
	const { hash } = useLocation();
	const navigate = useNavigate();
	// biome-ignore lint/correctness/useExhaustiveDependencies: 戻ってきたときに 1 回だけ
	useEffect(() => {
		if (hash === "#login-failed") {
			toast.add({ title: errors.loginFailed, type: "danger" });
			navigate("/", { replace: true });
		} else if (hash === "#logged-in") {
			const path = sessionStorage.getItem(RETURN_KEY) ?? "/";
			sessionStorage.removeItem(RETURN_KEY);
			navigate(path, { replace: true });
		}
	}, []);
}

function Welcome({ signedIn }: { signedIn: boolean }) {
	const { site, welcome, menu } = useCopy();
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
				<a
					className={buttonVariants({ size: "lg" })}
					href="/auth/login"
					onClick={() =>
						sessionStorage.setItem(RETURN_KEY, window.location.pathname)
					}
				>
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
