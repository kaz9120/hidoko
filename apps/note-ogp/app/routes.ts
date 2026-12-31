import { type RouteConfig, route } from "@react-router/dev/routes";

// 日本語はもとの URL、英語は /en の下。1 つの route にまとめておくと、言語を切り替えても
// 画面が作り直されず、作りかけのカバー画像が残る。
export default [
	route("en?", "routes/home.tsx"),
	route("en?/privacy", "routes/privacy.tsx"),
	route("en?/terms", "routes/terms.tsx"),
] satisfies RouteConfig;
