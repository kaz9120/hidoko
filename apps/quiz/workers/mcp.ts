// MCP サーバー。つないだ AI アシスタントに、利用者の成績を読ませる。成績を書き換えるツールは置かない。

import { OAuthResourceServer } from "@cloudflare/workers-oauth-provider";
import { createMcpHandler, McpServer } from "@modelcontextprotocol/server";
import * as z from "zod";
import { getCopy } from "../app/copy";
import { EMPTY_STATE, type StudyState } from "../app/lib/changes";
import { GENRE_IDS, TOPIC_IDS } from "../app/lib/genres";
import { missedQuestions, overview, reviews, topics, trend } from "./analysis";
import type { Env } from "./types";

const METADATA_PATH = "/.well-known/oauth-protected-resource/mcp";

export const isMcpPath = (pathname: string) =>
	pathname === "/mcp" || pathname === METADATA_PATH;

/** トークンの宛先。画面のトークンとは分け、互いに使えないようにする */
const mcpResourceOf = (env: Env) => `${env.PUBLIC_ORIGIN}/mcp`;

const { genres, site } = getCopy("ja");

// 説明を読むのは AI なので英語で書き、答える言語は利用者に合わせてもらう
const INSTRUCTIONS = `Kyoyo Quiz (${site.name}) is a practice app for Chishiki Kentei, a Japanese general knowledge exam with 500 four-choice questions, 50 in each of 10 genres. These tools read the study data of the signed-in user.

- Reply in the language the user writes in. Questions, answers, and genre names are in Japanese, so quote them as they are.
- For study advice, call get_overview first to see the days left, the estimated score, and the gap to the goal. Then use the other tools to look closer.
- To explain what the user is weak at, read the questions they actually missed with get_missed_questions and look for patterns.
- Accuracy in a topic with few answers can be off by chance. Give the number of answers along with it.
- The estimated score is a guide, not a guarantee.
- The data is as of the last time a device synced. It can't be changed from here, and questions are answered in the app.`;

const genre = z
	.enum(GENRE_IDS)
	.optional()
	.describe(
		`Genre. Omit for all. ${GENRE_IDS.map((id) => `${id}=${genres[id].name}`).join(", ")}`,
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
			title: site.name,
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
			title: "Study overview",
			description:
				"The big picture: days until the exam, estimated score and gap to the goal (with a breakdown by genre), study pace, reviews due, and how many questions have been studied. Use it at the start of a conversation.",
			inputSchema: z.object({}),
			annotations: READ_ONLY,
		},
		async () => json(overview(await load(), Date.now())),
	);

	server.registerTool(
		"get_topic_performance",
		{
			title: "Results by topic",
			description:
				"Accuracy for each topic within a genre, and its share of the real exam. Sorted by the points likely to be lost on the exam (expectedPointsLost), so working from the top raises the score fastest. Topics with no answers yet are ranked as if accuracy were 50%. firstTryAccuracyPercent counts only the first answer to each question and is closer to real exam performance.",
			inputSchema: z.object({
				genre,
				limit: z
					.int()
					.min(1)
					.max(60)
					.default(15)
					.describe("Number of topics to return. Use 60 for all"),
			}),
			annotations: READ_ONLY,
		},
		async (args) => json(topics(await load(), Date.now(), origin, args)),
	);

	server.registerTool(
		"get_accuracy_trend",
		{
			title: "Accuracy over time",
			description:
				"Answers and accuracy by day or week, plus the last 20 sessions. Accuracy includes questions answered again in review.",
			inputSchema: z.object({
				days: z
					.int()
					.min(1)
					.max(365)
					.default(28)
					.describe("Number of days to look back, ending today"),
				unit: z.enum(["day", "week"]).default("day"),
			}),
			annotations: READ_ONLY,
		},
		async (args) => json(trend(await load(), Date.now(), args)),
	);

	server.registerTool(
		"get_review_status",
		{
			title: "Reviews due",
			description:
				"Reviews due now with a breakdown by genre, how many days they are overdue, and how many come due in the next 14 days. Any question missed at least once, or that the user could not recall before seeing the options, goes into review. Only the first correct answer of a day counts toward the next interval.",
			inputSchema: z.object({}),
			annotations: READ_ONLY,
		},
		async () => json(reviews(await load(), Date.now(), origin)),
	);

	server.registerTool(
		"get_missed_questions",
		{
			title: "Missed questions",
			description:
				"Text, correct answer, wrong options, and explanation for questions the user has missed, or could not recall before seeing the options (timesMissed can be 0 for those). Questions not yet answered correctly since the miss come first, then those missed most often. Use it to find patterns or to teach ways to remember. Which wrong option was chosen is not recorded.",
			inputSchema: z.object({
				genre,
				topic: z
					.enum(TOPIC_IDS)
					.optional()
					.describe(
						"Topic letter: the topicId from get_topic_performance. Use together with genre",
					),
				onlyDue: z
					.boolean()
					.default(false)
					.describe("Only questions that are due for review"),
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
			resource_name: site.name,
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
