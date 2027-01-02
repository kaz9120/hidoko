import { describe, expect, test } from "bun:test";
import trends from "~/data/exam-trends.json";
import { EXAM_GENRE_IDS, GENRE_IDS, topicIdsOf } from "./genres";
import {
	applyAnswer,
	dueAt,
	EMPTY_PROGRESS,
	isDue,
	memorySteps,
	topicPriorities,
} from "./progress";
import { QUESTION_INDEX } from "./question-index";
import { loadQuestions } from "./questions";
import {
	createSession,
	hasUnseen,
	isSlow,
	nextRequest,
	recallTime,
	selectQuestions,
} from "./quiz";
import { examShare } from "./trends";

const DAY = 24 * 60 * 60 * 1000;
const NOW = 1_800_000_000_000;

describe("復習の間隔", () => {
	const id = QUESTION_INDEX[0].id;

	test("間違えた翌日に思い出せたら 3 日後、そのあとは 7、14、30 日後に出る", () => {
		let p = applyAnswer(EMPTY_PROGRESS, id, false, NOW);
		let at = NOW;
		for (const [days, next, steps] of [
			[1, 3, 1],
			[3, 7, 2],
			[7, 14, 3],
			[14, 30, 4],
			[30, 30, 5],
		]) {
			at += days * DAY;
			p = applyAnswer(p, id, true, at);
			expect(dueAt(p.records[id])).toBe(at + next * DAY);
			expect(memorySteps(p.records[id])).toBe(steps);
		}
	});

	test("迷った末に正解したら、間隔を延ばさずにもう一度出す", () => {
		const slow = (p: typeof EMPTY_PROGRESS, at: number) =>
			applyAnswer(p, id, true, at, undefined, true);
		const missed = applyAnswer(EMPTY_PROGRESS, id, false, NOW);
		const first = slow(missed, NOW + DAY);
		expect(dueAt(first.records[id])).toBe(NOW + 2 * DAY);
		const quick = applyAnswer(missed, id, true, NOW + DAY);
		const second = slow(quick, NOW + 4 * DAY);
		expect(dueAt(second.records[id])).toBe(NOW + 7 * DAY);
		// 迷わず答えられたら、次の段に進む
		const third = applyAnswer(second, id, true, NOW + 7 * DAY);
		expect(dueAt(third.records[id])).toBe(NOW + 14 * DAY);
	});

	test("問題文を読む時間は、迷った時間に数えない", () => {
		const open = { question: "平城京は、今のどの都道府県にあったか。" };
		expect(isSlow(open, 5000)).toBe(false);
		expect(isSlow(open, 9000)).toBe(true);
		const choice = {
			question: `${"次の都市のうち、".repeat(8)}首都はどれか。`,
		};
		expect(isSlow(choice, 9000)).toBe(false);
		expect(isSlow(choice, 15_000)).toBe(true);
	});

	test("一度も間違えていない問題は復習に出ない", () => {
		const p = applyAnswer(EMPTY_PROGRESS, id, true, NOW);
		expect(dueAt(p.records[id])).toBeUndefined();
		expect(isDue(p.records[id], NOW + 365 * DAY)).toBe(false);
	});

	test("間違えるとすぐ、日を分けて正解を重ねると 1 日後、3 日後に出る", () => {
		let p = applyAnswer(EMPTY_PROGRESS, id, false, NOW);
		expect(dueAt(p.records[id])).toBe(NOW);
		p = applyAnswer(p, id, true, NOW);
		expect(dueAt(p.records[id])).toBe(NOW + DAY);
		p = applyAnswer(p, id, true, NOW + DAY);
		expect(dueAt(p.records[id])).toBe(NOW + 4 * DAY);
		p = applyAnswer(p, id, false, NOW + 4 * DAY);
		expect(dueAt(p.records[id])).toBe(NOW + 4 * DAY);
	});

	test("同じ日に何度正解しても、1 回だけ数える", () => {
		let p = applyAnswer(EMPTY_PROGRESS, id, false, NOW);
		for (let i = 1; i <= 4; i++) p = applyAnswer(p, id, true, NOW + i);
		expect(p.records[id]).toMatchObject({ seen: 5, correct: 4, streak: 1 });
		expect(dueAt(p.records[id])).toBe(NOW + 4 + DAY);
	});

	test("解いた日のない古い記録も、次の正解から続けて数える", () => {
		const old = { seen: 2, correct: 1, streak: 1, missed: true, lastAt: NOW };
		const p = { ...EMPTY_PROGRESS, records: { [id]: old } };
		expect(applyAnswer(p, id, true, NOW + DAY).records[id].streak).toBe(2);
	});
});

describe("出題", () => {
	test("模試は本番と同じ順に 10 ジャンルが一巡し、重複しない", () => {
		const picked = selectQuestions(
			{ mode: "mock", count: 50 },
			QUESTION_INDEX,
			EMPTY_PROGRESS,
			NOW,
		);
		expect(picked).toHaveLength(50);
		expect(new Set(picked.map((q) => q.id)).size).toBe(50);
		picked.forEach((q, i) => {
			expect(q.genre).toBe(EXAM_GENRE_IDS[i % 10]);
		});
	});

	test("本番と同じ 500 問の模試を、重複なしで作れる", () => {
		const picked = selectQuestions(
			{ mode: "mock", count: 500 },
			QUESTION_INDEX,
			EMPTY_PROGRESS,
			NOW,
		);
		expect(new Set(picked.map((q) => q.id)).size).toBe(500);
		expect(picked.some((q) => q.genre === "news-2026")).toBe(false);
	});

	test("ジャンルを選んだ練習は、まだ解いていない問題を先に出す", () => {
		const pool = QUESTION_INDEX.filter((q) => q.genre === "science");
		const progress = pool
			.slice(5)
			.reduce((p, q) => applyAnswer(p, q.id, true, NOW), EMPTY_PROGRESS);
		const picked = selectQuestions(
			{ mode: "train", genre: "science", count: 5 },
			QUESTION_INDEX,
			progress,
			NOW,
		);
		expect(picked.map((q) => q.id).sort()).toEqual(
			pool
				.slice(0, 5)
				.map((q) => q.id)
				.sort(),
		);
	});

	test("難しさだけを選んだ練習は、その難しさの問題を 10 ジャンルから出す", () => {
		const picked = selectQuestions(
			{ mode: "train", level: 1, count: 10 },
			QUESTION_INDEX,
			EMPTY_PROGRESS,
			NOW,
		);
		expect(picked.map((q) => q.genre)).toEqual([...EXAM_GENRE_IDS]);
		expect(picked.every((q) => q.level === 1)).toBe(true);
	});

	test("続けて解く数は、残っている復習の数に合わせ、なければおまかせにする", () => {
		const session = createSession({ mode: "review", count: 20 }, [], NOW);
		const progress = QUESTION_INDEX.slice(0, 3).reduce(
			(p, q) => applyAnswer(p, q.id, false, NOW),
			EMPTY_PROGRESS,
		);
		expect(nextRequest(session, QUESTION_INDEX, progress, NOW)).toEqual({
			mode: "review",
			count: 3,
		});
		expect(nextRequest(session, QUESTION_INDEX, EMPTY_PROGRESS, NOW)).toEqual({
			mode: "quick",
			count: 10,
		});
	});

	test("続けて復習する数は、前の出題が多くても 5 問まで", () => {
		const progress = QUESTION_INDEX.slice(0, 12).reduce(
			(p, q) => applyAnswer(p, q.id, false, NOW),
			EMPTY_PROGRESS,
		);
		const session = createSession({ mode: "review", count: 20 }, [], NOW);
		expect(nextRequest(session, QUESTION_INDEX, progress, NOW).count).toBe(5);
	});

	test("復習には前に解いたときのことを添え、ほかの出題には添えない", async () => {
		const questions = await loadQuestions([QUESTION_INDEX[0].id]);
		const { id } = questions[0];
		const progress = applyAnswer(EMPTY_PROGRESS, id, false, NOW - 7 * DAY);
		const lastOf = (p?: typeof progress) =>
			createSession({ mode: "review", count: 1 }, questions, NOW, p).items[0]
				.last;
		expect(lastOf(progress)).toEqual({ days: 7, correct: false });
		expect(lastOf()).toBeUndefined();
	});

	test("選択肢がないと解けない問題では、選択肢を待たせない", () => {
		expect(
			recallTime("平城京は、今のどの都道府県にあったか。"),
		).toBeGreaterThan(0);
		expect(recallTime("主要7か国に含まれる国はどれか。")).toBe(0);
		expect(recallTime("赤道が通っていない国はどこか。")).toBe(0);
	});

	test("復習は、覚えかけ、前の日までの間違い、今日の間違いの順に選ぶ", () => {
		const ids = QUESTION_INDEX.slice(0, 12).map((q) => q.id);
		let p = EMPTY_PROGRESS;
		// 0〜3 は 5 日前に間違え、4 日前に思い出した。4〜7 は 2 日前、8〜11 は今日間違えた
		for (const id of ids.slice(0, 4)) {
			p = applyAnswer(p, id, false, NOW - 5 * DAY);
			p = applyAnswer(p, id, true, NOW - 4 * DAY);
		}
		for (const id of ids.slice(4, 8))
			p = applyAnswer(p, id, false, NOW - 2 * DAY);
		for (const id of ids.slice(8)) p = applyAnswer(p, id, false, NOW);
		const pick = (count: number) =>
			selectQuestions({ mode: "review", count }, QUESTION_INDEX, p, NOW)
				.map((q) => q.id)
				.sort();
		expect(pick(3).filter((id) => ids.indexOf(id) < 4)).toHaveLength(2);
		expect(pick(5).filter((id) => ids.indexOf(id) < 4)).toHaveLength(4);
		expect(pick(8)).toEqual(ids.slice(0, 8).sort());
		expect(pick(20)).toEqual([...ids].sort());
	});

	test("今日の間違いを何度復習しても、同じ問題だけが続かない", () => {
		const ids = QUESTION_INDEX.slice(0, 10).map((q) => q.id);
		let p = ids.reduce(
			(acc, id, i) => applyAnswer(acc, id, false, NOW + i),
			EMPTY_PROGRESS,
		);
		const seen = new Set<string>();
		for (let round = 1; round <= 2; round++) {
			const now = NOW + round * 60_000;
			for (const { id } of selectQuestions(
				{ mode: "review", count: 5 },
				QUESTION_INDEX,
				p,
				now,
			)) {
				seen.add(id);
				p = applyAnswer(p, id, false, now);
			}
		}
		expect(seen.size).toBe(10);
	});

	test("日付をまたいでも、数時間しかたっていなければ、きのうとは数えない", async () => {
		const questions = await loadQuestions([QUESTION_INDEX[0].id]);
		const { id } = questions[0];
		const night = new Date(2026, 5, 1, 23, 50).getTime();
		const p = applyAnswer(EMPTY_PROGRESS, id, false, night);
		const daysAt = (now: number) =>
			createSession({ mode: "review", count: 1 }, questions, now, p).items[0]
				.last?.days;
		expect(daysAt(night + 20 * 60_000)).toBe(0);
		expect(daysAt(night + 9 * 60 * 60_000)).toBe(1);
		const soon = applyAnswer(p, id, true, night + 20 * 60_000);
		expect(memorySteps(soon.records[id])).toBe(0);
	});

	test("おまかせは、解き終えたジャンルがあっても、解いた問題を混ぜない", () => {
		const p = QUESTION_INDEX.filter((q) => q.genre === "kotoba").reduce(
			(acc, q) => applyAnswer(acc, q.id, true, NOW),
			EMPTY_PROGRESS,
		);
		const picked = selectQuestions(
			{ mode: "quick", count: 10 },
			QUESTION_INDEX,
			p,
			NOW,
		);
		expect(picked).toHaveLength(10);
		expect(picked.some((q) => p.records[q.id])).toBe(false);
	});

	test("毎回迷う人も、たまった間違いに順に会える", () => {
		const ids = QUESTION_INDEX.slice(0, 20).map((q) => q.id);
		let p = ids.reduce(
			(acc, id) => applyAnswer(acc, id, false, NOW),
			EMPTY_PROGRESS,
		);
		const seen = new Set<string>();
		for (let day = 1; day <= 20; day++) {
			const now = NOW + day * DAY;
			for (const { id } of selectQuestions(
				{ mode: "review", count: 5 },
				QUESTION_INDEX,
				p,
				now,
			)) {
				seen.add(id);
				p = applyAnswer(p, id, true, now, undefined, true);
			}
		}
		expect(seen.size).toBe(20);
	});

	test("苦手克服は、解いたことのある問題を出さない", () => {
		const p = QUESTION_INDEX.slice(0, 2000).reduce(
			(acc, q) => applyAnswer(acc, q.id, false, NOW),
			EMPTY_PROGRESS,
		);
		const picked = selectQuestions(
			{ mode: "weak", count: 50 },
			QUESTION_INDEX,
			p,
			NOW,
		);
		expect(picked).toHaveLength(50);
		expect(picked.some((q) => p.records[q.id])).toBe(false);
	});

	test("練習は、範囲を解き終えるまで解いた問題を混ぜず、続きはおまかせにする", () => {
		const range = { genre: "science", topic: "a", level: 1 } as const;
		const pool = QUESTION_INDEX.filter(
			(q) => q.genre === "science" && q.topic === "a" && q.level === 1,
		);
		const request = { mode: "train", count: 10, ...range } as const;
		const solved = (count: number) =>
			pool
				.slice(0, count)
				.reduce((p, q) => applyAnswer(p, q.id, true, NOW), EMPTY_PROGRESS);
		const pick = (p: typeof EMPTY_PROGRESS) =>
			selectQuestions(request, QUESTION_INDEX, p, NOW);
		expect(pick(solved(pool.length - 3))).toHaveLength(3);
		const all = solved(pool.length);
		expect(hasUnseen(range, QUESTION_INDEX, all)).toBe(false);
		expect(pick(all)).toHaveLength(10);
		const session = createSession(request, [], NOW);
		expect(nextRequest(session, QUESTION_INDEX, all, NOW).mode).toBe("quick");
	});

	test("復習は、時期が来た問題だけを出す", () => {
		const [a, b] = QUESTION_INDEX;
		let p = applyAnswer(EMPTY_PROGRESS, a.id, false, NOW);
		p = applyAnswer(p, b.id, false, NOW);
		p = applyAnswer(p, b.id, true, NOW);
		const ids = (now: number) =>
			selectQuestions({ mode: "review", count: 10 }, QUESTION_INDEX, p, now)
				.map((q) => q.id)
				.sort();
		expect(ids(NOW)).toEqual([a.id]);
		expect(ids(NOW + DAY)).toEqual([a.id, b.id].sort());
	});

	test("苦手克服は、正答率の低いジャンルを多く出す", () => {
		const progress = QUESTION_INDEX.filter((_, i) => i % 2).reduce(
			(p, q) => applyAnswer(p, q.id, q.genre !== "sports", NOW),
			EMPTY_PROGRESS,
		);
		const picked = selectQuestions(
			{ mode: "weak", count: 20 },
			QUESTION_INDEX,
			progress,
			NOW,
		);
		const sports = picked.filter((q) => q.genre === "sports").length;
		expect(sports).toBeGreaterThan(10);
	});

	test("選択肢は正解と誤答 3 つをすべて含む", async () => {
		const [question] = await loadQuestions([QUESTION_INDEX[0].id]);
		const session = createSession({ mode: "quick", count: 1 }, [question], NOW);
		expect([...session.items[0].options].sort()).toEqual(
			[question.answer, ...question.distractors].sort(),
		);
	});
});

describe("分析", () => {
	test("出題傾向は各年ジャンルごとに 50 問", () => {
		for (const genre of EXAM_GENRE_IDS) {
			for (const counts of Object.values(trends.genres[genre])) {
				expect(counts.reduce((a, b) => a + b, 0)).toBe(50);
			}
		}
	});

	test("どの分野にも問題がある", () => {
		for (const genre of GENRE_IDS) {
			for (const topic of topicIdsOf(genre)) {
				expect(
					QUESTION_INDEX.some((q) => q.genre === genre && q.topic === topic),
				).toBe(true);
			}
		}
	});

	test("伸びしろは、間違えた分野だけを大きい順に返す", () => {
		const science = QUESTION_INDEX.filter((q) => q.genre === "science");
		const bio = science.filter((q) => q.topic === "c")[0];
		const geo = science.filter((q) => q.topic === "d")[0];
		const math = science.filter((q) => q.topic === "e")[0];
		let p = applyAnswer(EMPTY_PROGRESS, bio.id, false, NOW);
		p = applyAnswer(p, geo.id, false, NOW);
		p = applyAnswer(p, math.id, true, NOW);
		expect(
			topicPriorities(QUESTION_INDEX, p, examShare).map((t) => t.topic),
		).toEqual(["c", "d"]);
	});
});
