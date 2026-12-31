import { index, type RouteConfig, route } from "@react-router/dev/routes";

export default [
	index("routes/home.tsx"),
	// 先に HTML を作っておく画面は、日本語の分を /ja の下に書き出す。利用者には言語に関わらず
	// もとの URL で見せる（workers/pages.ts）。1 つの route にまとめないと、開いたあとに食い違う。
	route("ja?/signin", "routes/signin.tsx"),
	route("signup", "routes/signup.tsx"),
	route("verify-email", "routes/verify-email.tsx"),
	route("verify-email/password", "routes/verify-email.password.tsx"),
	// パスワード再設定の 4 ステップ。route 単位の独立画面で flat に並べる。
	route("reset", "routes/reset.tsx"),
	route("reset/sent", "routes/reset.sent.tsx"),
	route("reset/new", "routes/reset.new.tsx"),
	route("reset/done", "routes/reset.done.tsx"),
	// アカウント設定はレイアウト + Outlet でネストする。
	route("ja?/account", "routes/account.tsx", [
		index("routes/account._index.tsx"),
		route("profile", "routes/account.profile.tsx"),
		route("credentials", "routes/account.credentials.tsx"),
		route("passkeys", "routes/account.passkeys.tsx"),
		route("apps", "routes/account.apps.tsx"),
		route("sessions", "routes/account.sessions.tsx"),
		route("danger", "routes/account.danger.tsx"),
	]),
	route("ja?/terms", "routes/terms.tsx"),
	route("ja?/privacy", "routes/privacy.tsx"),
	// 注：/verify?token=… は workers/app.ts が掴むので SPA route には載せない。
	// 同意画面。サインイン済みで同意が要るときだけ、Worker がここへ通す。
	route("oauth/authorize", "routes/oauth.authorize.tsx"),
] satisfies RouteConfig;
