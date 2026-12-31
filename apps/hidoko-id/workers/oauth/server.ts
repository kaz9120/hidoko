// OAuth 2.1 の認可サーバー。プロトコルの処理は @cloudflare/workers-oauth-provider に任せ、
// ここではこの基盤での設定と、許可の一覧や取り消しだけを持つ。

import {
	type GrantSummary,
	OAuthAuthorizationServer,
} from "@cloudflare/workers-oauth-provider";
import { audit } from "../audit";
import type { Env } from "../types";

export const AUTHORIZE_PATH = "/oauth/authorize";
export const TOKEN_PATH = "/oauth/token";

/** アプリに渡せる利用者の情報。アプリごとの操作は、トークンの resource で分ける。 */
export const SCOPES = ["profile", "email"];

const REFRESH_TTL_SECONDS = 30 * 24 * 60 * 60;

/** 許可の記録に添える、一覧に出すための情報。 */
export interface GrantMetadata {
	clientName: string;
	clientDomain: string | null;
}

export interface GrantProps {
	userId: string;
}

/** `OAUTH_RESOURCES` を、resource からアプリの名前（`app/copy` の `apps`）を引ける形にする。 */
export function oauthResources(env: Env): Map<string, string> {
	return new Map(
		env.OAUTH_RESOURCES.split(",").map((entry) => {
			const at = entry.indexOf("=");
			return [entry.slice(at + 1).trim(), entry.slice(0, at).trim()];
		}),
	);
}

const servers = new Map<string, OAuthAuthorizationServer<Env>>();

export function oauthServer(
	env: Env,
	issuer: string,
): OAuthAuthorizationServer<Env> {
	const key = `${issuer} ${env.OAUTH_RESOURCES}`;
	let server = servers.get(key);
	if (!server) {
		server = new OAuthAuthorizationServer<Env>({
			issuer,
			authorizeEndpoint: AUTHORIZE_PATH,
			tokenEndpoint: TOKEN_PATH,
			resources: [...oauthResources(env).keys()],
			scopesSupported: SCOPES,
			// クライアントは、自分のドメインに置いた文書の URL で名乗る。誰でも登録できる
			// 窓口（DCR）は、名前を偽れて書き込みも増えるので開けない。
			clientIdMetadataDocumentEnabled: true,
			refreshTokenTTL: REFRESH_TTL_SECONDS,
			// 使い続けている間は切れず、30 日使わなければ切れる。
			refreshTokenIdleTTL: REFRESH_TTL_SECONDS,
			onError({ code, internal }) {
				audit("oauth_error", {
					code,
					reason: internal ? `${internal.category}/${internal.reason}` : "",
				});
			},
		});
		servers.set(key, server);
	}
	return server;
}

export async function listGrants(
	env: Env,
	issuer: string,
	userId: string,
): Promise<GrantSummary[]> {
	const oauth = oauthServer(env, issuer).getOAuthApi(env);
	const grants: GrantSummary[] = [];
	let cursor: string | undefined;
	do {
		const page = await oauth.listUserGrants(
			userId,
			cursor ? { cursor } : undefined,
		);
		grants.push(...page.items);
		cursor = page.cursor;
	} while (cursor);
	return grants;
}

/**
 * 利用者が出した許可をすべて取り消す。パスワードを変えたのに、乗っ取った人が
 * つないだアプリが残る、ということを防ぐ。先に済ませた D1 の変更を失敗に見せない
 * よう、KV の障害はログに残すだけにする。
 */
export async function revokeAllGrants(
	env: Env,
	issuer: string,
	userId: string,
): Promise<void> {
	try {
		const oauth = oauthServer(env, issuer).getOAuthApi(env);
		const grants = await listGrants(env, issuer, userId);
		if (!grants.length) return;
		await Promise.all(grants.map((g) => oauth.revokeGrant(g.id, userId)));
		audit("oauth_revoked", { userId, count: grants.length });
	} catch (err) {
		console.error("[hidoko-id] revoking grants failed", userId, err);
	}
}
