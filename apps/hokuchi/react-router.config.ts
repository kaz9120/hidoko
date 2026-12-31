import type { Config } from "@react-router/dev/config";

export default {
	// SPA モード。作品を読み書きするのは workers/app.ts
	ssr: false,
} satisfies Config;
