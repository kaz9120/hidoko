import { WorkerEntrypoint } from "cloudflare:workers";
import type { ValidatedAccessToken } from "@cloudflare/workers-oauth-provider";
import type { Env } from "../types";
import { type GrantProps, oauthServer } from "./server";

export interface AccountProps {
	userId: string;
	/** `profile` を許可したときだけ入る。 */
	displayName?: string | null;
	avatarUrl?: string | null;
	/** `email` を許可したときだけ入る。 */
	email?: string;
}

/**
 * アクセストークンを確かめ、利用者の今の情報を添えて返す。使えないトークンは null。
 * KV の取り消しは広まるのに 1 分ほどかかるので、アカウントの有無は毎回 D1 で確かめる。
 */
export async function validateAccessToken(
	env: Env,
	resource: string,
	token: string,
): Promise<ValidatedAccessToken<AccountProps> | null> {
	const valid: ValidatedAccessToken<GrantProps> | null = await oauthServer(
		env,
		env.PUBLIC_BASE_URL || "http://localhost:8787",
	).validateToken(resource, token, env);
	if (!valid) return null;
	const user = await env.DB.prepare(
		"SELECT id, email, display_name, avatar_url FROM users WHERE id = ?",
	)
		.bind(valid.props.userId)
		.first<{
			id: string;
			email: string;
			display_name: string | null;
			avatar_url: string | null;
		}>();
	if (!user) return null;
	return {
		...valid,
		props: {
			userId: user.id,
			...(valid.scope.includes("profile")
				? { displayName: user.display_name, avatarUrl: user.avatar_url || null }
				: {}),
			...(valid.scope.includes("email") ? { email: user.email } : {}),
		},
	};
}

/**
 * 各アプリの Worker が Service Binding で呼ぶ窓口。インターネットからは届かない。
 * アプリ側では `OAuthResourceServer` の `validateToken` に渡す。
 */
export class Identity extends WorkerEntrypoint<Env> {
	validateToken(resource: string, token: string) {
		return validateAccessToken(this.env, resource, token);
	}

	/** アプリが、削除されたアカウントのデータを片づけるときに確かめる。 */
	async userExists(userId: string): Promise<boolean> {
		const row = await this.env.DB.prepare("SELECT 1 FROM users WHERE id = ?")
			.bind(userId)
			.first();
		return row !== null;
	}
}
