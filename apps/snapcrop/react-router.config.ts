import type { Config } from "@react-router/dev/config";

export default {
	ssr: false,
	// クローラーは JS を実行しないので、meta タグを静的 HTML に焼き込む
	prerender: ["", "/privacy", "/terms"].flatMap((path) => [
		path || "/",
		`/en${path}`,
	]),
} satisfies Config;
