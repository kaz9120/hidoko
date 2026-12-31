import {
	index,
	layout,
	prefix,
	type RouteConfig,
	route,
} from "@react-router/dev/routes";

const PAGES = [
	"goal",
	"train",
	"review",
	"stats",
	"report",
	"challenge",
	"about",
	"account",
];

/** 同じ画面を言語ごとの URL に置く。id は言語ごとに分けないと重なる */
const pages = (locale: "ja" | "en") => [
	layout("routes/shell.tsx", { id: `${locale}/shell` }, [
		index("routes/home.tsx", { id: `${locale}/home` }),
		...PAGES.map((name) =>
			route(name, `routes/${name}.tsx`, { id: `${locale}/${name}` }),
		),
	]),
	route("quiz", "routes/quiz.tsx", { id: `${locale}/quiz` }),
];

export default [
	...pages("ja"),
	...prefix("en", pages("en")),
] satisfies RouteConfig;
