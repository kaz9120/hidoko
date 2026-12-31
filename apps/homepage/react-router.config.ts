import type { Config } from "@react-router/dev/config";

export default {
	ssr: false,
	prerender: ["/", "/en", "/privacy", "/en/privacy"],
} satisfies Config;
