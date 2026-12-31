import { useEffect } from "react";

// 全アプリで共通の ID。ページに出る値なので、秘密ではない。
// アプリごとの数字は、GA4 はホスト名、Clarity は URL で絞って見る。
const GA_ID = "G-7N7C9R9YY0";
const CLARITY_ID = "x7qs4xf8qj";

/**
 * 訪問者の同意なしに Cookie を置けない地域（EEA、イギリス、スイス）。
 * 同意のバナーを出す代わりに、計測しない。
 */
const CONSENT_COUNTRIES = new Set(
	(
		"AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE " +
		// EU の一部だが、国コードが別の地域
		"AX GF GP MF MQ RE YT " +
		"IS LI NO GB CH"
	).split(" "),
);

/** 本番の URL だけを計測する。手元と、PR のプレビュー（workers.dev）は数えない */
export const isMeasuredHost = (hostname: string): boolean =>
	/(^|\.)y-kaz\.com$/.test(hostname);

/** Cloudflare の /cdn-cgi/trace の答えから、計測してよい国かを決める。国が分からなければ計測しない */
export function isMeasuredCountry(trace: string): boolean {
	const country = /^loc=([A-Z]{2})$/m.exec(trace)?.[1];
	return (
		country !== undefined && country !== "XX" && !CONSENT_COUNTRIES.has(country)
	);
}

let started = false;

async function start() {
	if (started || !isMeasuredHost(location.hostname)) return;
	started = true;
	const response = await fetch("/cdn-cgi/trace");
	if (!response.ok || !isMeasuredCountry(await response.text())) return;
	startGa4();
	startClarity();
}

/**
 * GA4 と Microsoft Clarity でアクセスを計測する。見た目は持たない。
 *
 * 置く前に、そのアプリのプライバシーの説明に計測のことを書く。
 * 利用者が入れた文字や画像が画面に出るアプリでは、`<body data-clarity-mask="true">` を付け、
 * Clarity の画面の記録で伏せる。Clarity には、伏せ方を変える JavaScript の API はない。
 */
export function Analytics() {
	useEffect(() => {
		// 広告ブロッカーなどで失敗しても、アプリの動きには関係しない
		start().catch(() => {});
	}, []);
	return null;
}

type Queue = ((...args: unknown[]) => void) & { q?: unknown[] };

function load(src: string) {
	const script = document.createElement("script");
	script.async = true;
	script.src = src;
	document.head.appendChild(script);
}

function startGa4() {
	const w = window as unknown as { dataLayer?: unknown[] };
	w.dataLayer ??= [];
	const { dataLayer } = w;
	// gtag.js は配列ではなく arguments を受け取る
	function gtag(..._args: unknown[]) {
		// biome-ignore lint/complexity/noArguments: 上のとおり
		dataLayer.push(arguments);
	}
	gtag("js", new Date());
	gtag("config", GA_ID);
	load(`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`);
}

function startClarity() {
	const w = window as unknown as { clarity?: Queue };
	// 本体が読み込まれるまでの呼び出しをためておく、公式のスニペットと同じ形
	const clarity: Queue = (...args) => {
		clarity.q ??= [];
		clarity.q.push(args);
	};
	w.clarity ??= clarity;
	load(`https://www.clarity.ms/tag/${CLARITY_ID}`);
}
