import { AgentationDebugGate, Analytics, RestOfFonts } from "app-kit";
import { useLayoutEffect } from "react";
import {
	isRouteErrorResponse,
	Links,
	Meta,
	Outlet,
	Scripts,
	ScrollRestoration,
} from "react-router";
import { restoreTheme, Toaster, TooltipProvider } from "takibi-design-system";
import faviconUrl from "takibi-design-system/assets/logo/mark-cream.svg?url";
import type { Route } from "./+types/root";
import interUrl from "./fonts/inter.woff2?url";
import regularUrl from "./fonts/line-seed-400.woff2?url";
import boldUrl from "./fonts/line-seed-700.woff2?url";
import "./globals.css";
import { OGP_FONTS_HREF } from "./lib/fonts";
import { useCopy, useLocale, useLocalePath } from "./lib/locale";

export const links: Route.LinksFunction = () => [
	{ rel: "icon", type: "image/svg+xml", href: faviconUrl },
	// 画面の文字の書体（bun run fonts）。CSS を読み終える前に受け取り始める
	...[interUrl, regularUrl, boldUrl].map((href) => ({
		rel: "preload",
		as: "font",
		type: "font/woff2",
		href,
		crossOrigin: "anonymous" as const,
		// CSS と JavaScript を先に届けて、画面が出るのを遅らせない
		fetchPriority: "low" as const,
	})),
	// 台紙の書体は Google Fonts から読む
	{
		rel: "preconnect",
		href: "https://fonts.gstatic.com",
		crossOrigin: "anonymous",
	},
];

// 描く前に、保存した夜と昼の設定を当てる。ThemeToggle と同じキー（takibi-theme）を読む。
// takibi-theme がまだ無ければ、next-themes 時代のキー（theme）の値を一度だけ写して引き継ぐ。
const restoreThemeScript = `try{var s=localStorage,p=s.getItem("takibi-theme");if(p===null){var o=s.getItem("theme");if(o==="light"||o==="dark"){s.setItem("takibi-theme",o);p=o}}var l=p==="light"||(p==="system"&&matchMedia("(prefers-color-scheme: light)").matches);document.documentElement.dataset.theme=l?"light":"dark"}catch(e){}`;

export function Layout({ children }: { children: React.ReactNode }) {
	return (
		<html lang={useLocale()} suppressHydrationWarning>
			<head>
				<meta charSet="utf-8" />
				<meta name="viewport" content="width=device-width, initial-scale=1" />
				{/* biome-ignore lint/security/noDangerouslySetInnerHtml: 描く前にテーマを当てる、固定の短いスクリプト */}
				<script dangerouslySetInnerHTML={{ __html: restoreThemeScript }} />
				<Meta />
				<Links />
			</head>
			{/* 入力した文字と写真を外に送らない約束なので、Clarity の画面の記録では中身をすべて伏せる */}
			<body data-clarity-mask="true">
				{children}
				<Analytics />
				<AgentationDebugGate />
				<ScrollRestoration />
				<Scripts />
			</body>
		</html>
	);
}

export default function App() {
	// React が prerender の HTML を引き継ぐと、描く前に当てた data-theme が外れるので、引き継いだあとに当て直す
	// 描く前に当て直す。useEffect だと、昼の利用者に夜の画面が 1 フレーム出る
	useLayoutEffect(() => restoreTheme(), []);
	return (
		<TooltipProvider>
			<Outlet />
			<Toaster />
			<RestOfFonts />
			<RestOfFonts href={OGP_FONTS_HREF} />
		</TooltipProvider>
	);
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
	const { error: copy, legal } = useCopy();
	const path = useLocalePath();
	let message: string = copy.unexpected;
	let details: string | undefined;
	let stack: string | undefined;

	if (isRouteErrorResponse(error)) {
		if (error.status === 404) message = copy.notFound;
	} else if (import.meta.env.DEV && error && error instanceof Error) {
		details = error.message;
		stack = error.stack;
	}

	return (
		<main className="container mx-auto p-4 pt-16 text-fg">
			<h1 className="font-semibold text-2xl text-fg-strong">{message}</h1>
			{details && <p className="mt-2 text-fg-muted">{details}</p>}
			<a className="mt-4 inline-block text-brand underline" href={path("/")}>
				{legal.back}
			</a>
			{stack && (
				<pre className="mt-4 w-full overflow-x-auto rounded-md bg-surface-overlay p-4 text-xs">
					<code>{stack}</code>
				</pre>
			)}
		</main>
	);
}
