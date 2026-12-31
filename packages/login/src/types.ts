import type { AuthorizationServerBinding } from "@cloudflare/workers-oauth-provider";
import type { LoginSession } from "./session";

/** ログイン中の人。画面にはこの形のまま返す */
export interface Account {
	id: string;
	email: string | null;
}

/** hidoko-id の Worker が、Service Binding だけに公開している窓口（apps/hidoko-id/workers/oauth/identity.ts） */
export interface IdentityService
	extends AuthorizationServerBinding<{ userId: string; email?: string }> {
	userExists(userId: string): Promise<boolean>;
}

/** ログインに要る binding と値。アプリの Env はこれを含む */
export interface LoginEnv {
	/** 1 つのログインにつき 1 つ。名前は cookie の値のハッシュ */
	LOGIN_SESSION: DurableObjectNamespace<LoginSession>;
	IDENTITY: IdentityService;
	/** アカウントのサイト。トークンの発行と取り消しに使う */
	ID_SITE: { fetch(request: Request): Promise<Response> };
	PUBLIC_ORIGIN: string;
	ID_ORIGIN: string;
	/** 空なら、このサイトで公開している文書の URL を名乗る */
	OAUTH_CLIENT_ID: string;
}
