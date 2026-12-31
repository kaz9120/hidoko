import { type RouteConfig, route } from "@react-router/dev/routes";

// 日本語はもとの URL、英語は /en。
export default [
	route("en?", "routes/home.tsx"),
	route("en?/privacy", "routes/privacy.tsx"),
] satisfies RouteConfig;
