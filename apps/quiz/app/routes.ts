import {
	index,
	layout,
	type RouteConfig,
	route,
} from "@react-router/dev/routes";

export default [
	layout("routes/shell.tsx", [
		index("routes/home.tsx"),
		route("goal", "routes/goal.tsx"),
		route("train", "routes/train.tsx"),
		route("review", "routes/review.tsx"),
		route("stats", "routes/stats.tsx"),
		route("report", "routes/report.tsx"),
		route("challenge", "routes/challenge.tsx"),
		route("about", "routes/about.tsx"),
		route("account", "routes/account.tsx"),
	]),
	route("quiz", "routes/quiz.tsx"),
] satisfies RouteConfig;
