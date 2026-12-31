import { RestOfFonts } from "app-kit";
import { useLayoutEffect } from "react";
import {
	isRouteErrorResponse,
	Links,
	Meta,
	Outlet,
	Scripts,
	ScrollRestoration,
} from "react-router";
import { Toaster, TooltipProvider } from "takibi-design-system";
import faviconUrl from "takibi-design-system/assets/logo/mark-cream.svg?url";
import {
	localeWaitScript,
	revealLocale,
	useCopy,
	useLocale,
} from "~/lib/locale";
import type { Route } from "./+types/root";
import interUrl from "./fonts/inter.woff2?url";
import regularUrl from "./fonts/line-seed-400.woff2?url";
import boldUrl from "./fonts/line-seed-700.woff2?url";
import "./globals.css";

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
];

export function Layout({ children }: { children: React.ReactNode }) {
	return (
		// 夜（Takibi の既定）だけで見せるので、data-theme は付けない
		<html lang={useLocale()} suppressHydrationWarning>
			<head>
				<meta charSet="utf-8" />
				<meta name="viewport" content="width=device-width, initial-scale=1" />
				{/* biome-ignore lint/security/noDangerouslySetInnerHtml: 描く前に動かす、固定の短いスクリプト */}
				<script dangerouslySetInnerHTML={{ __html: localeWaitScript }} />
				<Meta />
				<Links />
			</head>
			<body>
				{children}
				<ScrollRestoration />
				<Scripts />
			</body>
		</html>
	);
}

/** 中身のない HTML で開いた画面は、JavaScript を待つ間は何も出さない。 */
export function HydrateFallback() {
	return null;
}

export default function App() {
	useLayoutEffect(revealLocale, []);
	return (
		<TooltipProvider>
			<Outlet />
			<Toaster />
			<RestOfFonts />
		</TooltipProvider>
	);
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
	const copy = useCopy();
	const notFound = isRouteErrorResponse(error) && error.status === 404;
	const stack =
		import.meta.env.DEV && error instanceof Error ? error.stack : undefined;

	return (
		<main className="mx-auto max-w-2xl px-6 pt-24 pb-16 text-fg">
			<h1 className="font-semibold text-fg-strong text-lg">
				{notFound ? copy.errors.page_not_found : copy.errors.default}
			</h1>
			{stack && (
				<pre className="mt-4 w-full overflow-x-auto rounded-md bg-surface-overlay p-4 text-xs">
					<code>{stack}</code>
				</pre>
			)}
		</main>
	);
}
