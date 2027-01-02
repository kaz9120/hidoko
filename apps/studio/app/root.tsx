import { RestOfFonts } from "app-kit";
import { useLayoutEffect } from "react";
import { Links, Meta, Outlet, Scripts, ScrollRestoration } from "react-router";
import { Toaster, TooltipProvider } from "takibi-design-system";
import faviconUrl from "takibi-design-system/assets/logo/mark-cream.svg?url";
import { Message } from "~/components/message";
import {
	currentCopy,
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
	// どの画面でも読むので、JavaScript を待たずに読み始める
	{
		rel: "preload",
		as: "fetch",
		href: "/api/works",
		crossOrigin: "anonymous",
	},
];

export const meta = () => {
	const { site } = currentCopy();
	return [
		{ title: site.title },
		{ name: "description", content: site.description },
	];
};

const LISTS = ["/", "/articles", "/themes"];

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
				{/* 作品から戻ったときに、一覧の見ていた所へ戻す */}
				<ScrollRestoration
					getKey={({ pathname, key }) =>
						LISTS.includes(pathname) ? pathname : key
					}
				/>
				<Scripts />
			</body>
		</html>
	);
}

export const HydrateFallback = () => null;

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
	const { errors } = useCopy();
	useLayoutEffect(revealLocale, []);
	if (import.meta.env.DEV) console.error(error);
	return <Message title={errors.default} home />;
}
