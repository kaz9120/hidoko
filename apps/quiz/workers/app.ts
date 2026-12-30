// quiz の Worker。画面は静的な HTML のまま配信し、ログインと成績の同期だけをここで受ける。

import { MAX_CHANGES, parseChange } from "../app/lib/changes";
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
import type { Env } from "./types";

export { LoginSession } from "./login-session";
export { StudyData } from "./study-data";

// __Host- を付けると、y-kaz.com の他のサブドメインには送られず、そちらから上書きもできない
const SESSION_COOKIE = "__Host-session";
const LOGIN_COOKIE = "__Host-login";
const LOGIN_SECONDS = 10 * 60;
const MAX_BODY_BYTES = 2_000_000;

type Handler = (request: Request, env: Env) => Promise<Response>;

const ROUTES: Record<string, Handler> = {
	"GET /oauth/client.json": async (_, env) => clientDocument(env),
	"GET /auth/login": handleLogin,
	[`GET ${CALLBACK_PATH}`]: handleCallback,
	"GET /api/me": handleMe,
	"POST /api/sync": handleSync,
	"POST /api/signout": handleSignOut,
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
async function handleLogin(_: Request, env: Env): Promise<Response> {
	const state = randomToken();
	const verifier = randomToken();
	return new Response(null, {
		status: 302,
		headers: {
			Location: await authorizeUrl(env, state, verifier),
			"Set-Cookie": cookie(LOGIN_COOKIE, `${state}.${verifier}`, LOGIN_SECONDS),
		},
	});
}

/** GET /auth/callback — アカウントのサイトから戻り、この端末のログインを始める */
async function handleCallback(request: Request, env: Env): Promise<Response> {
	const params = new URL(request.url).searchParams;
	const headers = new Headers();
	headers.append("Set-Cookie", cookie(LOGIN_COOKIE, "", 0));
	const back = (result: string) => {
		headers.set("Location", `${env.PUBLIC_ORIGIN}/account#${result}`);
		return new Response(null, { status: 302, headers });
	};

	const [state, verifier] = readCookie(request, LOGIN_COOKIE)?.split(".") ?? [];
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
		const account = await (await sessionOf(env, token)).start(tokens);
		if (!account) return back("login-failed");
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

/** POST /api/signout */
async function handleSignOut(request: Request, env: Env): Promise<Response> {
	const token = readCookie(request, SESSION_COOKIE);
	if (token) await (await sessionOf(env, token)).end();
	return Response.json(
		{},
		{ headers: { "Set-Cookie": cookie(SESSION_COOKIE, "", 0) } },
	);
}

/** この画面から送られたか。他のサブドメインは same-site なので、SameSite の cookie だけでは防げない */
function isSameOrigin(request: Request, env: Env): boolean {
	const site = request.headers.get("sec-fetch-site");
	if (site) return site === "same-origin";
	return request.headers.get("origin") === env.PUBLIC_ORIGIN;
}

async function allowClient(request: Request, env: Env): Promise<boolean> {
	try {
		const key = request.headers.get("cf-connecting-ip") ?? "unknown";
		return (await env.RL_CLIENT.limit({ key })).success;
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
	if (!isMcp && !Object.hasOwn(ROUTES, key)) {
		return pathname.startsWith("/api/")
			? error(404, "not_found")
			: env.ASSETS.fetch(request);
	}
	// MCP は cookie を見ず、トークンだけで確かめるので、ほかのサイトから呼ばれてもよい
	if (!isMcp && request.method !== "GET" && !isSameOrigin(request, env)) {
		return error(403, "cross_site");
	}
	if (!(await allowClient(request, env))) return error(429, "rate_limited");

	let res: Response;
	try {
		res = isMcp
			? await mcpServer(env).fetch(request, env, ctx)
			: await ROUTES[key](request, env);
	} catch (err) {
		console.error("[quiz] unhandled error", err);
		res = error(500, "internal_error");
	}
	res.headers.set("Cache-Control", "no-store");
	res.headers.set("X-Content-Type-Options", "nosniff");
	return res;
}

export default { fetch: route } satisfies ExportedHandler<Env>;
