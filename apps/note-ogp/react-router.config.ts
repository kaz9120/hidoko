import { join } from "node:path";
import type { Config } from "@react-router/dev/config";
import { inlineCss } from "app-kit/build";

export default {
	ssr: false,
	// クローラーは JS を実行しないので、meta タグを静的 HTML に焼き込む
	prerender: ["", "/privacy", "/terms"].flatMap((path) => [
		path || "/",
		`/en${path}`,
	]),
	buildEnd: ({ reactRouterConfig }) =>
		inlineCss(join(reactRouterConfig.buildDirectory, "client")),
} satisfies Config;
