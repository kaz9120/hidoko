import { AgentationDebugGate, Analytics, RestOfFonts } from "app-kit";
import { localePath } from "app-kit/locale";
import { useEffect, useLayoutEffect } from "react";
import {
	isRouteErrorResponse,
	Links,
	Meta,
	Outlet,
	Scripts,
	ScrollRestoration,
} from "react-router";
import {
	restoreTheme,
	Toaster,
	TooltipProvider,
	toast,
} from "takibi-design-system";
import faviconUrl from "takibi-design-system/assets/logo/mark-cream.svg?url";
import type { Route } from "./+types/root";
import interUrl from "./fonts/inter.woff2?url";
import regularUrl from "./fonts/line-seed-400.woff2?url";
import boldUrl from "./fonts/line-seed-700.woff2?url";
import "./globals.css";
import { startAnswerStats } from "./lib/answer-stats";
import { handoverScript, receiveHandover } from "./lib/handover";
import { useCopy, useLocale } from "./lib/locale";
import { startOffline } from "./lib/offline";
import { warmQuestions } from "./lib/questions";
import { startSync } from "./lib/sync";
import { warmPages, warmReview } from "./lib/warm";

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

// 描く前に、保存した夜と昼の設定を当てる。Takibi の useThemePreference と同じキーを読む
const restoreThemeScript = `try{var p=localStorage.getItem("takibi-theme"),l=p==="light"||(p==="system"&&matchMedia("(prefers-color-scheme: light)").matches);document.documentElement.dataset.theme=l?"light":"dark"}catch(e){}`;

// 画面が保存した値を読む前に取り込む
const handedOver = receiveHandover();

export function Layout({ children }: { children: React.ReactNode }) {
	const locale = useLocale();
	return (
		// 描く前のスクリプトが data-theme を当てるので、prerender の HTML と差分が出る
		<html lang={locale} suppressHydrationWarning>
			<head>
				<meta charSet="utf-8" />
				<meta
					name="viewport"
					content="width=device-width, initial-scale=1, viewport-fit=cover"
				/>
				{/* 前の URL から移る。受け取った成績を計測タグが読む前に URL から外すので、先頭に置く */}
				{/* biome-ignore lint/security/noDangerouslySetInnerHtml: 固定の短いスクリプト */}
				<script dangerouslySetInnerHTML={{ __html: handoverScript }} />
				{/* biome-ignore lint/security/noDangerouslySetInnerHtml: 描く前にテーマを当てる、固定の短いスクリプト */}
				<script dangerouslySetInnerHTML={{ __html: restoreThemeScript }} />
				<meta name="theme-color" content="#13110e" />
				<Meta />
				<Links />
				<link
					href={
						locale === "en"
							? "/manifest.en.webmanifest"
							: "/manifest.webmanifest"
					}
					rel="manifest"
				/>
			</head>
			{/* 成績とメールアドレスが出るので、Clarity の画面の記録では中身をすべて伏せる */}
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
	const { app } = useCopy();
	// React が prerender の HTML を引き継ぐと、描く前に当てた data-theme が外れるので、引き継いだあとに当て直す
	// 描く前に当て直す。useEffect だと、昼の利用者に夜の画面が 1 フレーム出る
	useLayoutEffect(() => restoreTheme(), []);
	// biome-ignore lint/correctness/useExhaustiveDependencies: 開いたときに 1 回だけ知らせる
	useEffect(() => {
		if (handedOver) toast.add({ title: app.handedOver });
	}, []);
	useEffect(() => startSync(), []);
	useEffect(() => {
		warmPages()
			.then(warmQuestions)
			.then(warmReview)
			// 読み終えたものを使い回せるように、最後に始める
			.then(startOffline)
			.catch(() => {});
	}, []);
	useEffect(() => startAnswerStats(), []);
	return (
		<TooltipProvider>
			<Outlet />
			<Toaster />
			<RestOfFonts />
		</TooltipProvider>
	);
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
	const { app, common } = useCopy();
	const locale = useLocale();
	let message: string = app.error;
	let details: string | undefined;
	let stack: string | undefined;

	if (isRouteErrorResponse(error)) {
		if (error.status === 404) message = app.notFound;
	} else if (import.meta.env.DEV && error && error instanceof Error) {
		details = error.message;
		stack = error.stack;
	}

	return (
		<main className="container mx-auto p-4 pt-16 text-fg">
			<h1 className="font-semibold text-2xl text-fg-strong">{message}</h1>
			{details && <p className="mt-2 text-fg-muted">{details}</p>}
			<a
				className="mt-4 inline-block text-brand underline"
				href={localePath(locale, "/")}
			>
				{common.backHome}
			</a>
			{stack && (
				<pre className="mt-4 w-full overflow-x-auto rounded-md bg-surface-overlay p-4 text-xs">
					<code>{stack}</code>
				</pre>
			)}
		</main>
	);
}
