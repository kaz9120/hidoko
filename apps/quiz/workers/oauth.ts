// アカウントのサイト（id.y-kaz.com）に対する、OAuth クライアントとしての処理。
// トークンはこの Worker の中だけで扱い、ブラウザには渡さない。

import { getCopy } from "../app/copy";
import type { Env } from "./types";

const CLIENT_PATH = "/oauth/client.json";
export const CALLBACK_PATH = "/auth/callback";

export interface Tokens {
	accessToken: string;
	refreshToken: string;
}

const clientId = (env: Env) =>
	env.OAUTH_CLIENT_ID || env.PUBLIC_ORIGIN + CLIENT_PATH;

const redirectUri = (env: Env) => env.PUBLIC_ORIGIN + CALLBACK_PATH;

/** このアプリの画面から使うトークンの宛先。hidoko-id の OAUTH_RESOURCES と合わせる */
export const resourceOf = (env: Env) => `${env.PUBLIC_ORIGIN}/api`;

/** MCP クライアントが使うトークンの宛先。画面のトークンとは分け、互いに使えないようにする */
export const mcpResourceOf = (env: Env) => `${env.PUBLIC_ORIGIN}/mcp`;

/** GET /oauth/client.json — アカウントのサイトが読みに来る、このアプリの情報 */
export const clientDocument = (env: Env) =>
	Response.json({
		client_id: env.PUBLIC_ORIGIN + CLIENT_PATH,
		client_name: getCopy("ja").site.name,
		client_uri: `${env.PUBLIC_ORIGIN}/`,
		redirect_uris: [redirectUri(env)],
		grant_types: ["authorization_code", "refresh_token"],
		response_types: ["code"],
		token_endpoint_auth_method: "none",
	});

const base64Url = (bytes: Uint8Array) =>
	btoa(String.fromCharCode(...bytes))
		.replaceAll("+", "-")
		.replaceAll("/", "_")
		.replaceAll("=", "");

export const randomToken = () =>
	base64Url(crypto.getRandomValues(new Uint8Array(32)));

export const sha256 = async (text: string) =>
	base64Url(
		new Uint8Array(
			await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)),
		),
	);

export async function authorizeUrl(
	env: Env,
	state: string,
	verifier: string,
): Promise<string> {
	const params = new URLSearchParams({
		response_type: "code",
		client_id: clientId(env),
		redirect_uri: redirectUri(env),
		code_challenge: await sha256(verifier),
		code_challenge_method: "S256",
		resource: resourceOf(env),
		scope: "email",
		state,
	});
	return `${env.ID_ORIGIN}/oauth/authorize?${params}`;
}

const postToken = (env: Env, body: Record<string, string>) =>
	env.ID_SITE.fetch(
		new Request(`${env.ID_ORIGIN}/oauth/token`, {
			method: "POST",
			body: new URLSearchParams({ client_id: clientId(env), ...body }),
		}),
	);

/** 使えないコードやトークンなら null。通信や相手の障害は例外にして、ログインが切れたことにしない */
async function requestTokens(
	env: Env,
	body: Record<string, string>,
): Promise<Tokens | null> {
	const res = await postToken(env, body);
	const json = (await res.json().catch(() => null)) as {
		error?: string;
		access_token?: string;
		refresh_token?: string;
	} | null;
	if (json?.error === "invalid_grant") return null;
	if (!res.ok || !json?.access_token || !json.refresh_token) {
		throw new Error(`token endpoint: ${res.status} ${json?.error ?? ""}`);
	}
	return { accessToken: json.access_token, refreshToken: json.refresh_token };
}

export const exchangeCode = (env: Env, code: string, verifier: string) =>
	requestTokens(env, {
		grant_type: "authorization_code",
		code,
		code_verifier: verifier,
		redirect_uri: redirectUri(env),
		resource: resourceOf(env),
	});

export const refreshTokens = (env: Env, refreshToken: string) =>
	requestTokens(env, {
		grant_type: "refresh_token",
		refresh_token: refreshToken,
		resource: resourceOf(env),
	});

/** アカウントの「つないだアプリ」からも消えるように、許可ごと取り消す */
export async function revokeTokens(env: Env, tokens: Tokens): Promise<void> {
	const res = await postToken(env, {
		token: tokens.refreshToken,
		token_type_hint: "refresh_token",
	});
	if (!res.ok) throw new Error(`revocation: ${res.status}`);
}
