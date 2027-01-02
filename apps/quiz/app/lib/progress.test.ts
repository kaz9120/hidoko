import { describe, expect, test } from "bun:test";
import trends from "~/data/exam-trends.json";
import { dayKey } from "./exam";
import { EXAM_GENRE_IDS, GENRE_IDS, topicIdsOf } from "./genres";
import {
	againAt,
	applyAnswer,
	dueAt,
	EMPTY_PROGRESS,
	isDue,
	type Progress,
	type QuizMode,
	topicPriorities,
} from "./progress";
import { QUESTION_INDEX } from "./question-index";
import { loadQuestions } from "./questions";
import { createSession, nextRequest, selectQuestions } from "./quiz";
import { examShare } from "./trends";

const DAY = 24 * 60 * 60 * 1000;
const NOW = 1_800_000_000_000;

describe("復習の間隔", () => {
	const id = QUESTION_INDEX[0].id;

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

	test("思い出せずに選択肢から正解したら、何回続けていても翌日に出す", () => {
		const key = (days: number) => dayKey(NOW + days * DAY);
		const known = [0, 1, 4].reduce(
			(p, d) => applyAnswer(p, id, true, NOW + d * DAY),
			EMPTY_PROGRESS,
		);
		const at = NOW + 11 * DAY;
		const p = applyAnswer(known, id, true, at, key(11), false);
		expect(p.records[id]).toMatchObject({ correct: 4, streak: 1, first: true });
		expect(dueAt(p.records[id])).toBe(at + DAY);
		// 次の日も思い出せなければ、また翌日
		const again = applyAnswer(p, id, true, at + DAY, key(12), false);
		expect(dueAt(again.records[id])).toBe(at + 2 * DAY);
	});

	test("初めに正解した問題も、7 日後、30 日後におまかせで確かめる", () => {
		expect(againAt(undefined)).toBeUndefined();
		let p = applyAnswer(EMPTY_PROGRESS, id, true, NOW);
		expect(againAt(p.records[id])).toBe(NOW + 7 * DAY);
		p = applyAnswer(p, id, true, NOW + 7 * DAY);
		expect(againAt(p.records[id])).toBe(NOW + 37 * DAY);
		p = applyAnswer(p, id, false, NOW + 37 * DAY);
		expect(againAt(p.records[id])).toBe(NOW + 37 * DAY);
	});
});

describe("おまかせに混ぜる復習", () => {
	const quick = (progress: Progress, now: number) =>
		selectQuestions(
			{ mode: "quick", count: 10 },
			QUESTION_INDEX,
			progress,
			now,
		);
	const solve = (ids: string[], correct: boolean, from = EMPTY_PROGRESS) =>
		ids.reduce((p, id) => applyAnswer(p, id, correct, NOW), from);
	const idsOf = (genre: string, count: number) =>
		QUESTION_INDEX.filter((q) => q.genre === genre)
			.slice(0, count)
			.map((q) => q.id);

	test("待っている復習が多くても半分までで、10 ジャンルの一巡は崩さない", () => {
		const missed = EXAM_GENRE_IDS.flatMap((g) => idsOf(g, 5));
		const picked = quick(solve(missed, false), NOW);
		expect(picked.map((q) => q.genre)).toEqual([...EXAM_GENRE_IDS]);
		expect(picked.filter((q) => missed.includes(q.id))).toHaveLength(5);
	});

	test("間違えた問題を、確かめる問題より先に出す", () => {
		const missed = EXAM_GENRE_IDS.slice(0, 3).flatMap((g) => idsOf(g, 1));
		const known = EXAM_GENRE_IDS.slice(3).flatMap((g) => idsOf(g, 1));
		const progress = solve(known, true, solve(missed, false));
		const picked = quick(progress, NOW + 7 * DAY).map((q) => q.id);
		expect(missed.every((id) => picked.includes(id))).toBe(true);
		expect(known.filter((id) => picked.includes(id))).toHaveLength(2);
	});

	test("時期が来ていない問題は出さず、時事も混ぜない", () => {
		const known = EXAM_GENRE_IDS.flatMap((g) => idsOf(g, 1));
		const news = idsOf("news-2026", 3);
		const progress = solve(news, false, solve(known, true));
		const picked = quick(progress, NOW + 6 * DAY).map((q) => q.id);
		expect(picked.some((id) => [...known, ...news].includes(id))).toBe(false);
	});

	test("1 つのジャンルだけを間違えていても、出すのは 1 巡に 1 問", () => {
		const missed = idsOf("science", 8);
		const picked = quick(solve(missed, false), NOW);
		expect(picked).toHaveLength(10);
		expect(picked.filter((q) => missed.includes(q.id))).toHaveLength(1);
	});
});

describe("選択肢を隠して始める問題", () => {
	test("一度解いた問題だけ。模試、挑戦状と、選択肢がないと解けない設問では隠さない", async () => {
		const [seen, fresh] = await loadQuestions(["geo-history-001", "art-003"]);
		const pick = {
			...seen,
			id: "pick",
			question: "次のうち、正しいのはどれか。",
		};
		const { records } = [seen.id, pick.id].reduce(
			(p, id) => applyAnswer(p, id, true, NOW),
			EMPTY_PROGRESS,
		);
		const recall = (mode: QuizMode) =>
			createSession(
				{ mode, count: 3 },
				[seen, fresh, pick],
				NOW,
				records,
			).items.map((i) => i.recall);
		for (const mode of ["quick", "review", "weak", "train"] as const)
			expect(recall(mode)).toEqual([true, false, false]);
		for (const mode of ["mock", "challenge"] as const)
			expect(recall(mode)).toEqual([false, false, false]);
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
		const progress = QUESTION_INDEX.reduce(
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
