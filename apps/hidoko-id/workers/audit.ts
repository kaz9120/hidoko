// セキュリティに関わる出来事を、Workers Logs で検索できる構造化ログとして残す。
// メールアドレス・トークン・パスワードは書かない。

export type AuditEvent =
	| "signup"
	| "email_verified"
	| "signin_succeeded"
	| "signin_failed"
	| "signout"
	| "google_linked"
	| "google_link_refused"
	| "password_reset"
	| "password_changed"
	| "email_change_requested"
	| "email_changed"
	| "sessions_revoked"
	| "account_deleted"
	| "oauth_authorized"
	| "oauth_denied"
	| "oauth_revoked"
	| "oauth_error"
	| "rate_limited"
	| "cross_site_blocked";

export function audit(
	event: AuditEvent,
	detail: Record<string, string | number> = {},
): void {
	console.log(JSON.stringify({ audit: event, ...detail }));
}
