// アプリの Worker に足す、ログインの経路。画面が呼ぶのは /auth/login、/api/me、/api/signout の 3 つ。

import {
	authorizeUrl,
	CALLBACK_PATH,
	CLIENT_PATH,
	clientDocument,
	exchangeCode,
	randomToken,
	sha256,
} from "./oauth";
import { SESSION_DAYS } from "./session";
import type { LoginEnv } from "./types";

export { randomToken, sha256 } from "./oauth";
export { LoginSession } from "./session";
export type { Account, IdentityService, LoginEnv } from "./types";

// __Host- を付けると、y-kaz.com の他のサブドメインには送られず、そちらから上書きもできない
const SESSION_COOKIE = "__Host-session";
// 2 つのタブで同時にログインしても混ざらないように、始めるたびに別の名前にする
const LOGIN_COOKIE = "__Host-login-";
/** 途中でやめたログインの cookie が積もらないように、新しいものだけを残す */
const MAX_LOGINS = 4;
// メールを待つ新規登録やパスワードの再設定を挟んでも、続きから戻れる長さにする
const LOGIN_SECONDS = 60 * 60;
/** cookie は 4,096 バイトまで。長すぎる戻り先は捨てる */
const MAX_RETURN_TO = 2000;

/** アカウントのサイトがログインのたびに読みに来る公開の文書。しばらく使い回してよい */
export const CLIENT_DOCUMENT = `GET ${CLIENT_PATH}`;

const cookie = (name: string, value: string, maxAge: number) =>
	`${name}=${value}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`;

const cookies = (request: Request) =>
	(request.headers.get("cookie") ?? "").split(";").map((part) => part.trim());

const readCookie = (request: Request, name: string) =>
	cookies(request)
		.find((part) => part.startsWith(`${name}=`))
		?.slice(name.length + 1);

const sessionCookie = (token: string) =>
	cookie(SESSION_COOKIE, token, SESSION_DAYS * 24 * 60 * 60);

const sessionOf = async (env: LoginEnv, token: string) =>
	env.LOGIN_SESSION.get(env.LOGIN_SESSION.idFromName(await sha256(token)));

/** ログイン中のアカウントと、期限を延ばす cookie。ログインしていなければ null */
export async function authenticate(request: Request, env: LoginEnv) {
	const token = readCookie(request, SESSION_COOKIE);
	if (!token) return null;
	const account = await (await sessionOf(env, token)).account();
	return (
		account && { account, headers: { "Set-Cookie": sessionCookie(token) } }
	);
}

/** この画面から送られたか。他のサブドメインは same-site なので、SameSite の cookie だけでは防げない */
export function isSameOrigin(request: Request, env: LoginEnv): boolean {
	const site = request.headers.get("sec-fetch-site");
	if (site) return site === "same-origin";
	return request.headers.get("origin") === env.PUBLIC_ORIGIN;
}

/** cookie は書き換えられるので、読めない値でも落とさない */
const decodePath = (value: string) => {
	try {
		return decodeURIComponent(value);
	} catch {
		return null;
	}
};

/** このサイトの中のパスだけを通す。ほかのサイトへ送られる書き方なら null */
function sitePath(value: string | null | undefined): string | null {
	if (!value?.startsWith("/")) return null;
	const base = "https://self.invalid";
	try {
		const url = new URL(value, base);
		const path = url.pathname + url.search;
		// "/.//evil.example" は "//evil.example" になり、ブラウザがほかのサイトとして読む
		return url.origin === base &&
			!path.startsWith("//") &&
			encodeURIComponent(path).length <= MAX_RETURN_TO
			? path
			: null;
	} catch {
		return null;
	}
}

interface Options {
	/** アカウントのサイトに名乗る、アプリの名前 */
	clientName: string;
	/** `return_to` がないときに戻る先のパス。`lang` は /auth/login に付けた言語 */
	returnPath: (lang: "ja" | "en") => string;
}

export function loginRoutes({ clientName, returnPath }: Options) {
	/** GET /auth/login — アカウントのサイトへ送る。`return_to` のパスに戻る */
	async function login(request: Request, env: LoginEnv): Promise<Response> {
		const state = randomToken();
		const verifier = randomToken();
		// 戻ってきたときに、始めた画面と同じ言語で開く
		const params = new URL(request.url).searchParams;
		const path =
			sitePath(params.get("return_to")) ??
			returnPath(params.get("lang") === "en" ? "en" : "ja");
		const headers = new Headers({
			Location: await authorizeUrl(env, state, verifier),
		});
		// ブラウザは、先に置いた cookie から順に送る
		const started = cookies(request).filter((c) => c.startsWith(LOGIN_COOKIE));
		for (const old of started.slice(0, -(MAX_LOGINS - 1))) {
			headers.append("Set-Cookie", cookie(old.split("=", 1)[0] ?? "", "", 0));
		}
		headers.append(
			"Set-Cookie",
			cookie(
				LOGIN_COOKIE + state,
				`${verifier}.${encodeURIComponent(path)}`,
				LOGIN_SECONDS,
			),
		);
		return new Response(null, { status: 302, headers });
	}

	/** GET /auth/callback — アカウントのサイトから戻り、この端末のログインを始める */
	async function callback(request: Request, env: LoginEnv): Promise<Response> {
		const params = new URL(request.url).searchParams;
		const headers = new Headers();
		const state = params.get("state") ?? "";
		const name = LOGIN_COOKIE + state;
		const started = /^[\w-]+$/.test(state) && readCookie(request, name);
		if (started) headers.append("Set-Cookie", cookie(name, "", 0));
		const [, verifier, returnTo = ""] =
			(started || "").match(/^([^.]+)\.(.+)$/) ?? [];
		const path = sitePath(decodePath(returnTo)) ?? returnPath("ja");
		const back = (result: string) => {
			headers.set("Location", `${env.PUBLIC_ORIGIN}${path}#${result}`);
			return new Response(null, { status: 302, headers });
		};

		const code = params.get("code");
		// 自分で始めたログインだけを受け取る。他人のアカウントにログインさせられるのを防ぐ
		if (!code || !verifier || params.get("iss") !== env.ID_ORIGIN) {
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
			console.error("[login] login failed", err);
			return back("login-failed");
		}
	}

	return {
		[CLIENT_DOCUMENT]: async (_: Request, env: LoginEnv) =>
			clientDocument(env, clientName),
		"GET /auth/login": login,
		[`GET ${CALLBACK_PATH}`]: callback,
		"GET /api/me": async (request: Request, env: LoginEnv) => {
			const auth = await authenticate(request, env);
			return Response.json(
				{ account: auth?.account ?? null },
				{ headers: auth?.headers },
			);
		},
		"POST /api/signout": async (request: Request, env: LoginEnv) => {
			const token = readCookie(request, SESSION_COOKIE);
			if (token) await (await sessionOf(env, token)).end();
			return Response.json(
				{},
				{ headers: { "Set-Cookie": cookie(SESSION_COOKIE, "", 0) } },
			);
		},
	};
}
