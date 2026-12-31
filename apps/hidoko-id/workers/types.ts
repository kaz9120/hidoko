// wrangler types が生成する Cloudflare.Env を土台に拡張する。
// `vars` は wrangler.jsonc の文字列をリテラル型として出してしまうので（dev では
// `.dev.vars` で値が変わる）、string に広げて比較できるようにする。
// `EMAIL` は wrangler.jsonc の send_email バインディング由来で
// `SendEmail` として生成済み。本番では必ず存在する。dev では実機接続せず
// `EMAIL_DEV_LOG=true` でフォールバックさせる前提。
type VarKeys =
	| "FIRST_PARTY_ORIGINS"
	| "OAUTH_RESOURCES"
	| "PUBLIC_BASE_URL"
	| "EMAIL_DEV_LOG"
	| "GOOGLE_CLIENT_ID"
	| "TURNSTILE_SITE_KEY";

export interface Env extends Omit<Cloudflare.Env, VarKeys> {
	FIRST_PARTY_ORIGINS: string;
	OAUTH_RESOURCES: string;
	PUBLIC_BASE_URL: string;
	EMAIL_DEV_LOG: string;
	// Google OIDC のクライアント ID。dev は `.dev.vars`、本番は wrangler.jsonc の
	// vars に書く（公開情報なので secret にしない）。secret は別管理。
	GOOGLE_CLIENT_ID: string;
	// Google OIDC の client_secret。本番は `wrangler secret put GOOGLE_CLIENT_SECRET`、
	// dev は `.dev.vars` に入れる。両方とも未設定だと OIDC start で 503 相当に倒す。
	GOOGLE_CLIENT_SECRET: string;
	// Turnstile のサイトキー（公開情報）とシークレット。片方でも空なら働かない。
	TURNSTILE_SITE_KEY: string;
	TURNSTILE_SECRET_KEY: string;
}
