import type { Config } from "@react-router/dev/config";

export default {
	ssr: false,
	// OGP クローラーは JS を実行しないので、meta タグを静的 HTML に焼き込む。
	// 下層ページも焼かないと、トップの HTML が返って描き直しになる。
	prerender: ["/", "/privacy", "/terms"],
} satisfies Config;
