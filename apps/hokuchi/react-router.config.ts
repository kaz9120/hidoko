import { join } from "node:path";
import type { Config } from "@react-router/dev/config";
import { inlineCss } from "app-kit/build";

export default {
	// SPA モード。作品を読み書きするのは workers/app.ts
	ssr: false,
	buildEnd: ({ reactRouterConfig }) =>
		inlineCss(join(reactRouterConfig.buildDirectory, "client")),
} satisfies Config;
