import { DurableObject } from "cloudflare:workers";
import type { Account } from "../app/lib/changes";
import { refreshTokens, resourceOf, revokeTokens, type Tokens } from "./oauth";
import type { Env } from "./types";

const DAY = 24 * 60 * 60 * 1000;
/** 使わないまま切れるまでの日数。アカウントのサイトの更新トークンに合わせる */
export const SESSION_DAYS = 30;

/** 1 つの端末のログイン。トークンを預かり、アカウントのサイトで取り消されたら終わる */
export class LoginSession extends DurableObject<Env> {
	private refreshing?: Promise<Tokens | null>;

	async start(tokens: Tokens): Promise<Account | null> {
		await this.ctx.storage.put("tokens", tokens);
		return this.account();
	}

	/** ログイン中のアカウント。切れていれば null */
	async account(): Promise<Account | null> {
		const tokens = await this.ctx.storage.get<Tokens>("tokens");
		if (!tokens) return null;
		await this.extend();
		const account = await this.validate(tokens);
		if (account) return account;

		// 更新トークンは使うたびに変わるので、同時に来たリクエストで 1 回だけ更新する
		this.refreshing ??= this.refresh(tokens).finally(() => {
			this.refreshing = undefined;
		});
		const next = await this.refreshing;
		const refreshed = next && (await this.validate(next));
		if (!refreshed) await this.ctx.storage.deleteAll();
		return refreshed;
	}

	async end(): Promise<void> {
		const tokens = await this.ctx.storage.get<Tokens>("tokens");
		await this.ctx.storage.deleteAll();
		if (tokens) await this.revoke(tokens);
	}

	override async alarm(): Promise<void> {
		await this.ctx.storage.deleteAll();
	}

	private async validate({ accessToken }: Tokens): Promise<Account | null> {
		const valid = await this.env.IDENTITY.validateToken(
			resourceOf(this.env),
			accessToken,
		);
		return (
			valid && { id: valid.props.userId, email: valid.props.email ?? null }
		);
	}

	private async revoke(tokens: Tokens): Promise<void> {
		await revokeTokens(this.env, tokens).catch((err) => {
			// 預かったトークンは消したので、この端末からはもう使えない
			console.error("[quiz] revoking tokens failed", err);
		});
	}

	private async refresh(tokens: Tokens): Promise<Tokens | null> {
		const current = await this.ctx.storage.get<Tokens>("tokens");
		// 確かめている間に、別のリクエストが更新し終えていた
		if (current?.accessToken !== tokens.accessToken) return current ?? null;
		const next = await refreshTokens(this.env, tokens.refreshToken);
		if (!next) return null;
		// 更新を待つ間にログアウトしていたら、ログインを復活させない
		if (!(await this.ctx.storage.get("tokens"))) {
			await this.revoke(next);
			return null;
		}
		await this.ctx.storage.put("tokens", next);
		return next;
	}

	/** 期限を延ばす。書き込みを減らすため、1 日に 1 回だけにする */
	private async extend(): Promise<void> {
		const expiresAt = Date.now() + SESSION_DAYS * DAY;
		const current = await this.ctx.storage.getAlarm();
		if (current === null || current < expiresAt - DAY) {
			await this.ctx.storage.setAlarm(expiresAt);
		}
	}
}
