// MCP サーバー。つないだ AI アシスタントに、利用者の成績を読ませる。成績を書き換えるツールは置かない。

import { OAuthResourceServer } from "@cloudflare/workers-oauth-provider";
import { createMcpHandler, McpServer } from "@modelcontextprotocol/server";
import * as z from "zod";
import { EMPTY_STATE, type StudyState } from "../app/lib/changes";
import { GENRE_IDS, GENRES, TOPIC_IDS } from "../app/lib/genres";
import { SITE_NAME } from "../app/lib/site";
import { missedQuestions, overview, reviews, topics, trend } from "./analysis";
import { mcpResourceOf } from "./oauth";
import type { Env } from "./types";

const METADATA_PATH = "/.well-known/oauth-protected-resource/mcp";

export const isMcpPath = (pathname: string) =>
	pathname === "/mcp" || pathname === METADATA_PATH;

const INSTRUCTIONS = `${SITE_NAME}は、知識検定（4択500問、10ジャンル各50問）の対策アプリ。ここでは、利用者本人の成績を読める。

- 学習の相談には、まず get_overview で試験までの日数、予想得点、目標との差をつかみ、必要に応じてほかのツールで掘り下げる。
- 苦手の中身を説明するときは、get_missed_questions で実際に間違えた問題を読み、共通する傾向を探す。
- 解いた数が少ない分野の正答率は、たまたま振れていることがある。数も添えて伝える。
- 予想得点は目安で、本番の点を保証しない。
- 成績は、端末がアプリで同期した時点のもの。ここから書き換えることはできない。問題はアプリで解いてもらう。`;

const genre = z
	.enum(GENRE_IDS)
	.optional()
	.describe(
		`ジャンル。省くと全部。${GENRES.map((g) => `${g.id}=${g.name}`).join("、")}`,
	);

const READ_ONLY = {
	readOnlyHint: true,
	destructiveHint: false,
	idempotentHint: true,
	openWorldHint: false,
};

const json = (value: unknown) => ({
	content: [{ type: "text" as const, text: JSON.stringify(value) }],
});

function createServer(env: Env, userId: string) {
	const origin = env.PUBLIC_ORIGIN;
	const load = async (): Promise<StudyState> =>
		(await env.STUDY_DATA.get(env.STUDY_DATA.idFromName(userId)).read()) ??
		EMPTY_STATE;

	const server = new McpServer(
		{
			name: "kyoyo-quiz",
			title: SITE_NAME,
			version: "1.0.0",
			websiteUrl: `${origin}/`,
			icons: [
				{
					src: `${origin}/icon-512.png`,
					mimeType: "image/png",
					sizes: ["512x512"],
				},
			],
		},
		{ instructions: INSTRUCTIONS },
	);

	server.registerTool(
		"get_overview",
		{
			title: "学習の状況",
			description:
				"学習の全体像。試験までの日数、予想得点と目標との差（ジャンルごとの内訳つき）、学習のペース、復習のたまり具合、学習した問題の数を返す。相談の初めに使う。",
			inputSchema: z.object({}),
			annotations: READ_ONLY,
		},
		async () => json(overview(await load(), Date.now())),
	);

	server.registerTool(
		"get_topic_performance",
		{
			title: "分野ごとの成績",
			description:
				"ジャンルの中の分野ごとの正答率と、本番での出題の割合。本番で落としそうな点（expectedPointsLost）の大きい順なので、上から取り組むと点が伸びやすい。まだ解いていない分野は、正答率を 50% とみなして並べる。firstTryAccuracyPercent は初めて解いたときの正答率で、本番の実力に近い。",
			inputSchema: z.object({
				genre,
				limit: z
					.int()
					.min(1)
					.max(60)
					.default(15)
					.describe("返す分野の数。すべて見るときは 60"),
			}),
			annotations: READ_ONLY,
		},
		async (args) => json(topics(await load(), Date.now(), origin, args)),
	);

	server.registerTool(
		"get_accuracy_trend",
		{
			title: "正答率の推移",
			description:
				"日ごと、または週ごとの解いた数と正答率と、最近の出題の結果 20 回分。正答率には、復習で解き直した分も入る。",
			inputSchema: z.object({
				days: z
					.int()
					.min(1)
					.max(365)
					.default(28)
					.describe("今日までの何日分を見るか"),
				unit: z.enum(["day", "week"]).default("day"),
			}),
			annotations: READ_ONLY,
		},
		async (args) => json(trend(await load(), Date.now(), args)),
	);

	server.registerTool(
		"get_review_status",
		{
			title: "復習のたまり具合",
			description:
				"時期の来た復習の数とジャンルごとの内訳、遅れている日数、この先 14 日に時期が来る数。復習に出るのは、一度でも間違えた問題。",
			inputSchema: z.object({}),
			annotations: READ_ONLY,
		},
		async () => json(reviews(await load(), Date.now(), origin)),
	);

	server.registerTool(
		"get_missed_questions",
		{
			title: "間違えた問題",
			description:
				"間違えたことのある問題の本文、正解、誤答の選択肢、解説。いま間違えたままのもの、間違えた回数の多いものから返す。苦手の傾向を探したり、覚え方を教えたりするときに使う。どの誤答を選んだかは残っていない。",
			inputSchema: z.object({
				genre,
				topic: z
					.enum(TOPIC_IDS)
					.optional()
					.describe(
						"分野の記号。get_topic_performance の topicId。genre と一緒に指定する",
					),
				onlyDue: z
					.boolean()
					.default(false)
					.describe("復習の時期が来たものだけにする"),
				limit: z.int().min(1).max(50).default(20),
			}),
			annotations: READ_ONLY,
		},
		async (args) =>
			json(await missedQuestions(await load(), Date.now(), origin, args)),
	);

	return server;
}

/** /mcp と、その認証の案内。トークンが使えなければ、つなぎ方を添えて 401 を返す */
export const mcpServer = (env: Env) =>
	new OAuthResourceServer<Env, { userId: string }>({
		resourceMetadata: {
			resource: mcpResourceOf(env),
			authorization_servers: [env.ID_ORIGIN],
			resource_name: SITE_NAME,
		},
		validateToken:
			({ IDENTITY }) =>
			(resource, token) =>
				IDENTITY.validateToken(resource, token),
		handler: {
			fetch: (request, env, ctx) =>
				createMcpHandler(() => createServer(env, ctx.props.userId), {
					onerror: (err) => console.error("[quiz] mcp", err),
				}).fetch(request),
		},
	});
