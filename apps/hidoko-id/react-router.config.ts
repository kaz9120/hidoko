import { join } from "node:path";
import type { Config } from "@react-router/dev/config";
import { inlineCss } from "app-kit/build";

export default {
	// SPA モード。サーバー側ロジック（D1 / KV / セッション）は workers/app.ts が担う。
	ssr: false,
	// よく最初に開く画面は中身の入った HTML を作っておき、JavaScript を待たずに見せる。
	// どの HTML を返すかは workers/pages.ts が決める。
	prerender: [
		"/signin",
		"/terms",
		"/privacy",
		"/account",
		"/account/credentials",
		"/account/apps",
		"/account/sessions",
		"/account/danger",
	].flatMap((path) => [path, `/ja${path}`]),
	buildEnd: ({ reactRouterConfig }) =>
		inlineCss(join(reactRouterConfig.buildDirectory, "client")),
} satisfies Config;
