// quiz の Worker。画面は静的な HTML のまま配信し、ログインと成績の同期だけをここで受ける。

import type { Locale } from "app-kit/copy";
import { basePath, localePath } from "app-kit/locale";
import { MAX_ANSWERS, parseAnswerStat } from "../app/lib/answer-stats";
import { MAX_CHANGES, parseChange } from "../app/lib/changes";
import { parseReport, reportQuery } from "../app/lib/report";
import { REPORT_IMAGE, shareMeta } from "../app/lib/share-meta";
import { ogDir, ogImage, SITE_URL } from "../app/lib/site";
import { SESSION_DAYS } from "./login-session";
import { isMcpPath, mcpServer } from "./mcp";
import {
	authorizeUrl,
	CALLBACK_PATH,
	clientDocument,
	exchangeCode,
	randomToken,
	sha256,
} from "./oauth";
import { addAnswers } from "./question-stats";
import { drawReportImage } from "./report-image";
import type { Env } from "./types";

export { LoginSession } from "./login-session";
export { StudyData } from "./study-data";

// __Host- を付けると、y-kaz.com の他のサブドメインには送られず、そちらから上書きもできない
const SESSION_COOKIE = "__Host-session";
const LOGIN_COOKIE = "__Host-login";
const LOGIN_SECONDS = 10 * 60;
const MAX_BODY_BYTES = 2_000_000;
const MAX_ANSWERS_BYTES = 64_000;

type Handler = (request: Request, env: Env) => Promise<Response>;

const CLIENT_DOCUMENT = "GET /oauth/client.json";

const ROUTES: Record<string, Handler> = {
	[CLIENT_DOCUMENT]: async (_, env) => clientDocument(env),
	"GET /auth/login": handleLogin,
	[`GET ${CALLBACK_PATH}`]: handleCallback,
	"GET /api/me": handleMe,
	"POST /api/sync": handleSync,
	"POST /api/signout": handleSignOut,
	"POST /api/answers": handleAnswers,
};

const cookie = (name: string, value: string, maxAge: number) =>
	`${name}=${value}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`;

const readCookie = (request: Request, name: string) =>
	(request.headers.get("cookie") ?? "")
		.split(";")
		.map((part) => part.trim())
		.find((part) => part.startsWith(`${name}=`))
		?.slice(name.length + 1);

const sessionCookie = (token: string) =>
	cookie(SESSION_COOKIE, token, SESSION_DAYS * 24 * 60 * 60);

const error = (status: number, code: string) =>
	Response.json({ error: code }, { status });

const sessionOf = async (env: Env, token: string) =>
	env.LOGIN_SESSION.get(env.LOGIN_SESSION.idFromName(await sha256(token)));

/** ログイン中のアカウントと、期限を延ばす cookie。ログインしていなければ null */
async function authenticate(request: Request, env: Env) {
	const token = readCookie(request, SESSION_COOKIE);
	if (!token) return null;
	const account = await (await sessionOf(env, token)).account();
	return (
		account && { account, headers: { "Set-Cookie": sessionCookie(token) } }
	);
}

/** GET /auth/login — アカウントのサイトへ送る */
async function handleLogin(request: Request, env: Env): Promise<Response> {
	const state = randomToken();
	const verifier = randomToken();
	// 戻ってきたときに、始めた画面と同じ言語で開く
	const lang = new URL(request.url).searchParams.get("lang");
	const locale = lang === "en" ? "en" : "ja";
	return new Response(null, {
		status: 302,
		headers: {
			Location: await authorizeUrl(env, state, verifier),
			"Set-Cookie": cookie(
				LOGIN_COOKIE,
				`${state}.${verifier}.${locale}`,
				LOGIN_SECONDS,
			),
		},
	});
}

/** GET /auth/callback — アカウントのサイトから戻り、この端末のログインを始める */
async function handleCallback(request: Request, env: Env): Promise<Response> {
	const params = new URL(request.url).searchParams;
	const headers = new Headers();
	headers.append("Set-Cookie", cookie(LOGIN_COOKIE, "", 0));
	const [state, verifier, lang] =
		readCookie(request, LOGIN_COOKIE)?.split(".") ?? [];
	const account = localePath(lang === "en" ? "en" : "ja", "/account");
	const back = (result: string) => {
		headers.set("Location", `${env.PUBLIC_ORIGIN}${account}#${result}`);
		return new Response(null, { status: 302, headers });
	};

	const code = params.get("code");
	// 自分で始めたログインだけを受け取る。他人のアカウントにログインさせられるのを防ぐ
	if (
		!code ||
		!state ||
		!verifier ||
		params.get("state") !== state ||
		params.get("iss") !== env.ID_ORIGIN
	) {
		return back("login-failed");
	}
	try {
		const tokens = await exchangeCode(env, code, verifier);
		if (!tokens) return back("login-failed");
		const token = randomToken();
		const started = await (await sessionOf(env, token)).start(tokens);
		if (!started) return back("login-failed");
		const old = readCookie(request, SESSION_COOKIE);
		if (old) await (await sessionOf(env, old)).end();
		headers.append("Set-Cookie", sessionCookie(token));
		return back("logged-in");
	} catch (err) {
		console.error("[quiz] login failed", err);
		return back("login-failed");
	}
}

/** GET /api/me */
async function handleMe(request: Request, env: Env): Promise<Response> {
	const auth = await authenticate(request, env);
	return Response.json(
		{ account: auth?.account ?? null },
		{ headers: auth?.headers },
	);
}

/** POST /api/sync — 端末の変更を受け取り、ほかの端末の変更を返す */
async function handleSync(request: Request, env: Env): Promise<Response> {
	const auth = await authenticate(request, env);
	if (!auth) return error(401, "signed_out");

	const text = await request.text();
	if (text.length > MAX_BODY_BYTES) return error(413, "too_large");
	let body: { accountId?: unknown; revision?: unknown; changes?: unknown };
	try {
		body = JSON.parse(text) ?? {};
	} catch {
		return error(400, "invalid_body");
	}
	// 別のタブでアカウントを切り替えていたら、前の人の成績を混ぜない
	if (body.accountId !== auth.account.id) return error(409, "account_changed");
	if (!Array.isArray(body.changes) || body.changes.length > MAX_CHANGES) {
		return error(400, "invalid_body");
	}
	const changes = body.changes.flatMap((c) => parseChange(c) ?? []);
	// 読めない変更は捨てる。端末には当たっているので、成績の全体を返して合わせる
	const revision =
		changes.length === body.changes.length && typeof body.revision === "number"
			? body.revision
			: undefined;

	const { id } = auth.account;
	const data = env.STUDY_DATA.get(env.STUDY_DATA.idFromName(id));
	const result = await data.sync(id, revision, changes);
	if (!result) return error(413, "too_large");
	return Response.json(result, { headers: auth.headers });
}

/** POST /api/answers — 問題ごとの全員の数に足す。cookie は見ず、誰の解答かは残さない */
async function handleAnswers(request: Request, env: Env): Promise<Response> {
	const text = await request.text();
	if (text.length > MAX_ANSWERS_BYTES) return error(413, "too_large");
	let body: { answers?: unknown };
	try {
		body = JSON.parse(text) ?? {};
	} catch {
		return error(400, "invalid_body");
	}
	if (!Array.isArray(body.answers) || body.answers.length > MAX_ANSWERS) {
		return error(400, "invalid_body");
	}
	const answers = body.answers.flatMap((a) => parseAnswerStat(a) ?? []);
	if (answers.length > 0) {
		if (!(await allow(env.RL_ANSWERS, request, answers.length))) {
			return error(429, "rate_limited");
		}
		await addAnswers(env, answers);
	}
	return new Response(null, { status: 204 });
}

/** POST /api/signout */
async function handleSignOut(request: Request, env: Env): Promise<Response> {
	const token = readCookie(request, SESSION_COOKIE);
	if (token) await (await sessionOf(env, token)).end();
	return Response.json(
		{},
		{ headers: { "Set-Cookie": cookie(SESSION_COOKIE, "", 0) } },
	);
}

const SHARE_PAGES = ["/report", "/challenge"];

/**
 * 通知表と挑戦状のページ。リンクを貼ったときに出る見出しと画像を、リンクの中身に合わせて書き換える。
 * クローラーは JS を実行しないので、画面の側では変えられない。
 */
async function sharePage(request: Request, env: Env): Promise<Response> {
	const url = new URL(request.url);
	const meta = shareMeta(url);
	if (!meta) return env.ASSETS.fetch(request);
	const path = url.pathname.replace(/\/$/, "");
	const page = await env.ASSETS.fetch(new URL(`${path}/`, url));
	if (!page.ok) return page;

	const values: Record<string, string> = {
		description: meta.description,
		"og:title": meta.title,
		"og:description": meta.description,
		"og:image": new URL(meta.image, SITE_URL).href,
		"og:url": new URL(path + url.search, SITE_URL).href,
	};
	const res = new HTMLRewriter()
		.on("meta", {
			element(el) {
				const name = el.getAttribute("property") ?? el.getAttribute("name");
				const value = name && values[name];
				if (value) el.setAttribute("content", value);
			},
		})
		.transform(new Response(page.body, page));
	// 中身を変えたので、元の HTML の印では比べられない
	res.headers.delete("ETag");
	return res;
}

const REPORT_IMAGES = new Map<string, Locale>(
	(["ja", "en"] as const).map((locale) => [
		ogDir(locale) + REPORT_IMAGE,
		locale,
	]),
);

// 型は DOM のものが優先されるので、Workers だけにある default を付け足す
const edgeCache = () => (caches as unknown as { default: Cache }).default;

/** 通知表のリンクの画像。作れなければ、サイトの画像で代える */
async function reportImage(
	request: Request,
	env: Env,
	ctx: ExecutionContext,
	locale: Locale,
): Promise<Response> {
	const url = new URL(request.url);
	const report = parseReport(url.searchParams);
	const fallback = () =>
		env.ASSETS.fetch(new URL(ogImage(locale, "site"), url));
	if (!report) return fallback();
	// 余分な値を付けたリンクで、同じ画像を何度も作らせない
	const key = new URL(`${url.pathname}?${reportQuery(report)}`, url).href;
	try {
		const cached = await edgeCache().match(key);
		if (cached) return cached;
		const read = async (name: string) => {
			const res = await env.ASSETS.fetch(
				new URL(`${ogDir(locale)}report/${name}.png`, url),
			);
			if (!res.ok) throw new Error(`${name} がない`);
			return new Uint8Array(await res.arrayBuffer());
		};
		const [base, parts] = await Promise.all([read(report.type), read("parts")]);
		const image = await drawReportImage(report, base, parts);
		const res = new Response(image, {
			headers: {
				"Content-Type": "image/png",
				"Cache-Control": "public, max-age=86400",
			},
		});
		ctx.waitUntil(edgeCache().put(key, res.clone()));
		return res;
	} catch (err) {
		console.error("[quiz] report image failed", err);
		return fallback();
	}
}

/** この画面から送られたか。他のサブドメインは same-site なので、SameSite の cookie だけでは防げない */
function isSameOrigin(request: Request, env: Env): boolean {
	const site = request.headers.get("sec-fetch-site");
	if (site) return site === "same-origin";
	return request.headers.get("origin") === env.PUBLIC_ORIGIN;
}

/** 1 つの IP からの回数が、制限に収まっているか */
async function allow(
	limiter: RateLimit,
	request: Request,
	delta = 1,
): Promise<boolean> {
	try {
		const key = request.headers.get("cf-connecting-ip") ?? "unknown";
		return (await limiter.limit({ key, delta })).success;
	} catch (err) {
		// 制限の仕組みが落ちても、同期は止めない
		console.error("[quiz] rate limiter failed", err);
		return true;
	}
}

async function route(
	request: Request,
	env: Env,
	ctx: ExecutionContext,
): Promise<Response> {
	const { pathname } = new URL(request.url);
	const key = `${request.method} ${pathname}`;
	const isMcp = isMcpPath(pathname);
	if (
		request.method === "GET" &&
		SHARE_PAGES.includes(basePath(pathname).replace(/\/$/, ""))
	) {
		return sharePage(request, env);
	}
	const imageLocale = REPORT_IMAGES.get(pathname);
	if (imageLocale && ["GET", "HEAD"].includes(request.method)) {
		if (!(await allow(env.RL_CLIENT, request)))
			return error(429, "rate_limited");
		return reportImage(request, env, ctx, imageLocale);
	}
	if (!isMcp && !Object.hasOwn(ROUTES, key)) {
		return pathname.startsWith("/api/")
			? error(404, "not_found")
			: env.ASSETS.fetch(request);
	}
	// MCP は cookie を見ず、トークンだけで確かめるので、ほかのサイトから呼ばれてもよい
	if (!isMcp && request.method !== "GET" && !isSameOrigin(request, env)) {
		return error(403, "cross_site");
	}
	if (!(await allow(env.RL_CLIENT, request))) return error(429, "rate_limited");

	let res: Response;
	try {
		res = isMcp
			? await mcpServer(env).fetch(request, env, ctx)
			: await ROUTES[key](request, env);
	} catch (err) {
		console.error("[quiz] unhandled error", err);
		res = error(500, "internal_error");
	}
	// アカウントのサイトがログインのたびに読みに来る公開の文書だけは、しばらく使い回してよい
	res.headers.set(
		"Cache-Control",
		key === CLIENT_DOCUMENT && res.ok ? "public, max-age=3600" : "no-store",
	);
	res.headers.set("X-Content-Type-Options", "nosniff");
	return res;
}

export default { fetch: route } satisfies ExportedHandler<Env>;
