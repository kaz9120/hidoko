import { beforeEach, describe, expect, test } from "bun:test";
import {
	Client,
	StreamableHTTPClientTransport,
} from "@modelcontextprotocol/client";
import { Device, ID_ORIGIN, ORIGIN, TestApp } from "./harness";

const A = "a@example.com";
const B = "b@example.com";
const DAY = 24 * 60 * 60 * 1000;

let app: TestApp;
beforeEach(() => {
	app = new TestApp();
	app.idSite.mcpAccess.set("mcp-a", A);
	app.idSite.mcpAccess.set("mcp-b", B);
});

const jstDay = (time: number) =>
	new Date(time + DAY * (9 / 24)).toISOString().slice(0, 10);

const answer = (questionId: string, correct: boolean, at = Date.now()) => ({
	id: crypto.randomUUID(),
	type: "answer",
	questionId,
	correct,
	at,
	day: jstDay(at),
});

/** 画面からログインして解き、成績を同期する */
async function study(changes: unknown[], user = A) {
	const device = new Device(app);
	await device.login(user);
	const res = await device.post("/api/sync", {
		accountId: `id-of-${user}`,
		changes,
	});
	expect(res.status).toBe(200);
}

async function connect(token: string, mode: "auto" | "legacy" = "auto") {
	const client = new Client(
		{ name: "test", version: "1.0.0" },
		{ versionNegotiation: { mode } },
	);
	await client.connect(
		new StreamableHTTPClientTransport(new URL(`${ORIGIN}/mcp`), {
			fetch: (url, init) => app.fetch(new Request(url, init)),
			requestInit: { headers: { authorization: `Bearer ${token}` } },
		}),
	);
	return {
		client,
		// biome-ignore lint/suspicious/noExplicitAny: ツールごとに形の違う JSON を読む
		async call(name: string, args: Record<string, unknown> = {}): Promise<any> {
			const { content, isError } = await client.callTool({
				name,
				arguments: args,
			});
			const text = content[0]?.type === "text" ? content[0].text : "";
			if (isError) throw new Error(text);
			return JSON.parse(text);
		},
	};
}

describe("接続", () => {
	const post = (headers: Record<string, string> = {}) =>
		app.fetch(
			new Request(`${ORIGIN}/mcp`, { method: "POST", headers, body: "{}" }),
		);

	test("トークンがなければ、アカウントのサイトへたどれる 401 を返す", async () => {
		const res = await post();
		expect(res.status).toBe(401);
		const url = `${ORIGIN}/.well-known/oauth-protected-resource/mcp`;
		expect(res.headers.get("www-authenticate")).toContain(
			`resource_metadata="${url}"`,
		);
		const metadata = await app.fetch(new Request(url));
		expect(await metadata.json()).toMatchObject({
			resource: `${ORIGIN}/mcp`,
			authorization_servers: [ID_ORIGIN],
		});
	});

	test("画面の cookie やトークンでは使えない", async () => {
		const device = new Device(app);
		await device.login(A);
		expect((await device.post("/mcp", {})).status).toBe(401);
		const [token] = app.idSite.access.keys();
		expect((await post({ authorization: `Bearer ${token}` })).status).toBe(401);
	});

	test("削除されたアカウントのトークンと、多すぎる依頼を断る", async () => {
		app.idSite.users.delete(A);
		const headers = { authorization: "Bearer mcp-a" };
		expect((await post(headers)).status).toBe(401);
		app.limited = true;
		expect((await post(headers)).status).toBe(429);
	});

	test.each(["auto", "legacy"] as const)(
		"新旧どちらの版のクライアントでも、読み取り専用のツールが見える（%s）",
		async (mode) => {
			const { client, call } = await connect("mcp-a", mode);
			const { tools } = await client.listTools();
			expect(tools.map((t) => t.name).sort()).toEqual([
				"get_accuracy_trend",
				"get_missed_questions",
				"get_overview",
				"get_review_status",
				"get_topic_performance",
			]);
			expect(tools.every((t) => t.annotations?.readOnlyHint)).toBe(true);
			expect(client.getInstructions()).toContain("Chishiki Kentei");
			expect(await call("get_overview")).toHaveProperty("forecast.score");
		},
	);
});

describe("分析", () => {
	test("解いていなくても答え、保存領域を作らない", async () => {
		const { call } = await connect("mcp-a");
		expect(await call("get_overview")).toMatchObject({
			lastAnsweredOn: null,
			goal: { isSetByUser: false, score: 450 },
			pace: { answeredToday: 0, streakDays: 0 },
			coverage: { triedQuestions: 0, accuracyPercent: null },
		});
		expect((await call("get_topic_performance")).topics).toHaveLength(15);
		expect((await call("get_review_status")).dueNow).toBe(0);
		expect((await call("get_missed_questions")).questions).toEqual([]);
		expect(app.study.objects.get(`id-of-${A}`)?.storage.data.size).toBe(0);
	});

	test("自分の成績だけを読む", async () => {
		await study([answer("art-001", false)]);
		const mine = await (await connect("mcp-a")).call("get_overview");
		const other = await (await connect("mcp-b")).call("get_overview");
		expect(mine.coverage.triedQuestions).toBe(1);
		expect(other.coverage.triedQuestions).toBe(0);
	});

	test("目標、ペース、連続して解いた日数をまとめる", async () => {
		const now = Date.now();
		const goal = { target: 400, daily: 30, examDate: jstDay(now + 10 * DAY) };
		await study([
			{ id: crypto.randomUUID(), type: "goal", goal },
			answer("art-001", true, now - 2 * DAY),
			answer("art-002", true, now - DAY),
			answer("art-003", false, now),
		]);
		const { call } = await connect("mcp-a");
		expect(await call("get_overview")).toMatchObject({
			today: jstDay(now),
			exam: { daysLeft: 10 },
			goal: { isSetByUser: true, score: 400, questionsPerDay: 30 },
			pace: { answeredToday: 1, answeredLast7Days: 3, streakDays: 3 },
			review: { dueNow: 1 },
		});
	});

	test("間違えの多い分野を先に出し、練習の画面へのリンクを添える", async () => {
		await study(
			Array.from({ length: 20 }, (_, i) =>
				answer(`art-${String(i + 1).padStart(3, "0")}`, false),
			),
		);
		const { call } = await connect("mcp-a");
		const { topics, totalTopics } = await call("get_topic_performance", {
			genre: "art",
		});
		expect(totalTopics).toBe(5);
		expect(topics[0].accuracyPercent).toBe(0);
		expect(topics[0].practiceUrl).toBe(
			`${ORIGIN}/train?genre=art&topic=${topics[0].topicId}`,
		);
		const lost = topics.map(
			(t: { expectedPointsLost: number }) => t.expectedPointsLost,
		);
		expect(lost).toEqual([...lost].sort((a, b) => b - a));
	});

	test("推移は、解いていない日も 0 で埋め、週でもまとめる", async () => {
		const now = Date.now();
		await study([
			answer("art-001", true, now - 8 * DAY),
			answer("art-002", true, now),
			answer("art-003", false, now),
		]);
		const { call } = await connect("mcp-a");
		const byDay = await call("get_accuracy_trend", { days: 10 });
		expect(byDay.points).toHaveLength(10);
		expect(byDay.points.at(-1)).toMatchObject({
			to: jstDay(now),
			answers: 2,
			accuracyPercent: 50,
		});
		expect(byDay.points.at(-2).accuracyPercent).toBeNull();
		const byWeek = await call("get_accuracy_trend", { days: 10, unit: "week" });
		expect(byWeek.points.map((p: { answers: number }) => p.answers)).toEqual([
			1, 2,
		]);
	});

	test("復習の遅れと、この先の予定を数える", async () => {
		const now = Date.now();
		await study([
			answer("art-001", false, now - 9 * DAY),
			answer("kotoba-001", false, now - DAY),
			answer("kotoba-001", true, now),
			answer("kotoba-002", true, now),
		]);
		const status = await (await connect("mcp-a")).call("get_review_status");
		expect(status).toMatchObject({
			dueNow: 1,
			overdue7DaysOrMore: 1,
			oldestOverdueDays: 9,
			dueByGenre: [{ genreId: "art", due: 1 }],
			everMissed: 2,
			notYetCorrectedSinceMiss: 1,
		});
		expect(status.upcoming[3]).toEqual({
			day: jstDay(now + 3 * DAY),
			due: 1,
		});
	});

	test("間違えた問題を、間違えたままのものから本文つきで返す", async () => {
		const now = Date.now();
		await study([
			answer("kotoba-001", false, now - 2),
			answer("kotoba-001", true, now - 1),
			answer("kotoba-002", false, now),
			answer("kotoba-003", true, now),
			answer("art-001", false, now),
		]);
		const { call } = await connect("mcp-a");
		const kotoba = await call("get_missed_questions", { genre: "kotoba" });
		expect(kotoba.matched).toBe(2);
		expect(
			kotoba.questions.map((q: { correctInARow: number }) => q.correctInARow),
		).toEqual([0, 1]);
		expect(kotoba.questions[0].question).toBeString();
		expect(kotoba.questions[0].distractors).toHaveLength(3);
		const due = await call("get_missed_questions", { onlyDue: true, limit: 1 });
		expect(due.matched).toBe(2);
		expect(due.questions).toHaveLength(1);
	});

	test("画像の問題には、答えを明かさない説明と画像の URL を添える", async () => {
		await study([answer("geo-history-321", false)]);
		const { call } = await connect("mcp-a");
		const { questions } = await call("get_missed_questions");
		expect(questions[0].image).toEqual({
			description: expect.any(String),
			url: `${ORIGIN}/images/geo-history-321.webp`,
		});
	});

	test("ない分野や、範囲の外の数は断る", async () => {
		const { call } = await connect("mcp-a");
		expect(call("get_missed_questions", { genre: "x" })).rejects.toThrow();
		expect(call("get_accuracy_trend", { days: 9999 })).rejects.toThrow();
	});
});
