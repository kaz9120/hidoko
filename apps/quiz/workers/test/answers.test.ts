import { beforeEach, describe, expect, test } from "bun:test";
import { MAX_ANSWERS_PER_DAY } from "../question-stats";
import { Device, TestApp } from "./harness";

let app: TestApp;
let device: Device;
beforeEach(() => {
	app = new TestApp();
	device = new Device(app);
});

const answer = (over: Record<string, unknown> = {}) => ({
	id: "art-001",
	version: "0123abcd",
	correct: true,
	first: true,
	...over,
});
const send = async (answers: unknown, headers?: Record<string, string>) =>
	(await device.post("/api/answers", { answers }, headers)).status;
const rows = () =>
	app.stats
		.query(
			"SELECT question_id, version, first_total, first_correct, repeat_total, repeat_correct FROM question_stats ORDER BY question_id, version",
		)
		.values();
const total = () =>
	app.stats.query("SELECT sum(answers) FROM answer_days").values()[0][0];

describe("問題ごとの全体の正答率", () => {
	test("ログインしていなくても、初めてと 2 回目以降を分けて足す", async () => {
		expect(await send([answer(), answer({ id: "art-002" })])).toBe(204);
		expect(
			await send([
				answer({ correct: false }),
				answer({ first: false }),
				answer({ first: false, correct: false }),
			]),
		).toBe(204);
		expect(rows()).toEqual([
			["art-001", "0123abcd", 2, 1, 2, 1],
			["art-002", "0123abcd", 1, 1, 0, 0],
		]);
		expect(total()).toBe(5);
	});

	test("問題を直したあとの解答は、別の行で数える", async () => {
		await send([answer(), answer({ version: "ffffffff" })]);
		expect(rows()).toHaveLength(2);
	});

	test("収録していない問題や形の合わないものは数えない", async () => {
		expect(
			await send([
				answer({ id: "art-999999" }),
				answer({ version: "x" }),
				answer({ correct: 1 }),
				null,
			]),
		).toBe(204);
		expect(await send("x")).toBe(400);
		expect(await send(Array(501).fill(answer()))).toBe(400);
		expect(rows()).toEqual([]);
	});

	test("ほかのサイトからは受け取らない", async () => {
		expect(await send([answer()], { "sec-fetch-site": "same-site" })).toBe(403);
		expect(rows()).toEqual([]);
	});

	test("500 問の模試は 1 回で数え、続けて大量に送ると断る", async () => {
		expect(await send(Array(500).fill(answer()))).toBe(204);
		expect(await send([answer()])).toBe(429);
		expect(total()).toBe(500);
	});

	test("1 日の上限を超えたら、その日はもう書き込まない", async () => {
		await send([answer()]);
		app.stats.run("UPDATE answer_days SET answers = ?", [MAX_ANSWERS_PER_DAY]);
		expect(await send([answer()])).toBe(204);
		expect(rows()).toEqual([["art-001", "0123abcd", 1, 1, 0, 0]]);
		expect(total()).toBe(MAX_ANSWERS_PER_DAY);
	});
});
