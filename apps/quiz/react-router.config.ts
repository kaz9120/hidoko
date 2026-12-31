import type { Config } from "@react-router/dev/config";

export default {
	ssr: false,
	// クローラーは JS を実行しないので、meta タグを静的 HTML に焼き込む
	prerender: [
		"/",
		"/goal",
		"/train",
		"/review",
		"/stats",
		"/report",
		"/challenge",
		"/about",
		"/account",
		"/quiz",
	],
} satisfies Config;
