import { Analytics, RestOfFonts } from "app-kit";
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
import type { Route } from "./+types/root";
import interUrl from "./fonts/inter.woff2?url";
import regularUrl from "./fonts/line-seed-400.woff2?url";
import boldUrl from "./fonts/line-seed-700.woff2?url";
import "./globals.css";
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
];

const SPECULATION_RULES = JSON.stringify({
	prefetch: [
		{ where: { href_matches: "https://*.y-kaz.com/*" }, eagerness: "moderate" },
	],
});

export function Layout({ children }: { children: React.ReactNode }) {
	return (
		// 夜（Takibi の既定）だけで見せるので、data-theme は付けない
		<html lang={useLocale()}>
			<head>
				<meta charSet="utf-8" />
				<meta name="viewport" content="width=device-width, initial-scale=1" />
				<Meta />
				<Links />
				{/* 作者のアプリへのリンクは、指を載せたときに先に読んでおく */}
				<script
					// biome-ignore lint/security/noDangerouslySetInnerHtml: 固定の短い指定
					dangerouslySetInnerHTML={{ __html: SPECULATION_RULES }}
					type="speculationrules"
				/>
			</head>
			<body>
				{children}
				<Analytics />
				<ScrollRestoration />
				<Scripts />
			</body>
		</html>
	);
}

export default function App() {
	return (
		<TooltipProvider>
			<Outlet />
			<Toaster />
			<RestOfFonts />
		</TooltipProvider>
	);
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
	const { error: copy } = useCopy();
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
		<main className="mx-auto max-w-2xl px-6 pt-24 pb-16 text-fg">
			<h1 className="font-semibold text-2xl text-fg-strong">{message}</h1>
			{details && <p className="mt-2 text-fg-muted">{details}</p>}
			<a className="mt-4 inline-block text-brand underline" href={path("/")}>
				{copy.home}
			</a>
			{stack && (
				<pre className="mt-4 w-full overflow-x-auto rounded-md bg-surface-overlay p-4 text-xs">
					<code>{stack}</code>
				</pre>
			)}
		</main>
	);
}
