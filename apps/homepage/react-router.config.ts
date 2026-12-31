import { join } from "node:path";
import type { Config } from "@react-router/dev/config";
import { inlineCss } from "app-kit/build";

export default {
	ssr: false,
	prerender: ["/", "/en", "/privacy", "/en/privacy"],
	buildEnd: ({ reactRouterConfig }) =>
		inlineCss(join(reactRouterConfig.buildDirectory, "client")),
} satisfies Config;
