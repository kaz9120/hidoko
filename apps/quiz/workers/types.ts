import type { AuthorizationServerBinding } from "@cloudflare/workers-oauth-provider";
import type { LoginSession } from "./login-session";
import type { StudyData } from "./study-data";

/** hidoko-id の Worker が、Service Binding だけに公開している窓口（apps/hidoko-id/workers/oauth/identity.ts） */
export interface IdentityService
	extends AuthorizationServerBinding<{ userId: string; email?: string }> {
	userExists(userId: string): Promise<boolean>;
}

export interface Env {
	ASSETS: Fetcher;
	/** 1 つのログインにつき 1 つ。名前は cookie の値のハッシュ */
	LOGIN_SESSION: DurableObjectNamespace<LoginSession>;
	/** 1 人の利用者につき 1 つ。名前は利用者の ID */
	STUDY_DATA: DurableObjectNamespace<StudyData>;
	IDENTITY: IdentityService;
	/** アカウントのサイト。トークンの発行と取り消しに使う */
	ID_SITE: { fetch(request: Request): Promise<Response> };
	/** 問題ごとの、全員の解答を足した数 */
	QUESTION_STATS: D1Database;
	RL_CLIENT: RateLimit;
	RL_ANSWERS: RateLimit;
	PUBLIC_ORIGIN: string;
	ID_ORIGIN: string;
	/** 空なら、このサイトで公開している文書の URL を名乗る */
	OAUTH_CLIENT_ID: string;
}
