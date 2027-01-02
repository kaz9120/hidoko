import {
	index,
	layout,
	type RouteConfig,
	route,
} from "@react-router/dev/routes";

export default [
	layout("routes/shell.tsx", [
		index("routes/works.tsx"),
		route("articles", "routes/articles.tsx"),
		route("works/:id", "routes/work.tsx"),
		route("themes", "routes/themes.tsx"),
		route("themes/add/:id", "routes/add-theme.tsx"),
		route("guides", "routes/guides.tsx"),
		route("connect", "routes/connect.tsx"),
		route("plan", "routes/plan.tsx"),
	]),
	route("*", "routes/not-found.tsx"),
] satisfies RouteConfig;
