import { describe, expect, test } from "bun:test";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { fill } from "app-kit/copy";
import { localePath } from "app-kit/locale";
import { getCopy } from "~/copy";
import {
	CHALLENGE_SIZE,
	challengePath,
	challengeText,
	compareScore,
	createChallenge,
	parseChallenge,
} from "./challenge";
import { EXAM_GENRE_IDS } from "./genres";
import { applyAnswer, EMPTY_PROGRESS, type Progress } from "./progress";
import { metaById, QUESTION_INDEX } from "./question-index";
import {
	buildReport,
	gradeOf,
	MIN_PER_SUBJECT,
	parseReport,
	remainingCount,
	reportPath,
	selectMissing,
	subjectsOf,
	TYPE_IDS,
} from "./report";
import { statRows } from "./report-layout";
import { shareMeta } from "./share-meta";
import { ogDir, ogImage, SITE_URL } from "./site";

const at = (path: string) => new URL(path, SITE_URL);

/** 各教科を size 問ずつ解き、教科ごとに correct で決めた数だけ正解した成績 */
function study(size: number, correct: (index: number) => number): Progress {
	let progress = EMPTY_PROGRESS;
	EXAM_GENRE_IDS.forEach((genre, i) => {
		QUESTION_INDEX.filter((q) => q.genre === genre)
			.slice(0, size)
			.forEach((q, n) => {
				progress = applyAnswer(progress, q.id, n < correct(i), 1);
			});
	});
	return progress;
}

const reportOf = (progress: Progress) =>
	buildReport(subjectsOf(QUESTION_INDEX, progress), progress.days);

describe("通知表", () => {
	test("正答率を 5 段階にする", () => {
		expect([1, 0.85, 0.84, 0.7, 0.55, 0.4, 0.39, 0].map(gradeOf)).toEqual([
			5, 5, 4, 4, 3, 2, 1, 1,
		]);
	});

	test("全教科を決まった数だけ解くまではできあがらない", () => {
		const progress = study(MIN_PER_SUBJECT - 1, () => 1);
		const subjects = subjectsOf(QUESTION_INDEX, progress);
		expect(buildReport(subjects, progress.days)).toBeUndefined();
		expect(remainingCount(subjects)).toBe(10);

		const ids = selectMissing(subjects, QUESTION_INDEX, progress, 50);
		expect(ids.map((id) => metaById(id)?.genre)).toEqual([...EXAM_GENRE_IDS]);
		const done = ids.reduce((p, id) => applyAnswer(p, id, true, 2), progress);
		expect(reportOf(done)).toBeDefined();
	});

	test("得意な教科が二つ名になる", () => {
		const science = EXAM_GENRE_IDS.indexOf("science");
		const report = reportOf(study(5, (i) => (i === science ? 5 : 2)));
		expect(report).toEqual({
			type: "science",
			percent: 46,
			grades: [2, 2, 2, 2, 2, 5, 2, 2, 2, 2],
			studied: 50,
			longest: 1,
		});
	});

	test("どの教科も高ければ万能選手になり、低くそろっていてもならない", () => {
		expect(reportOf(study(5, () => 4))?.type).toBe("all");
		expect(reportOf(study(5, () => 1))?.type).not.toBe("all");
	});

	test("解き直して正解しても、評価は変わらない", () => {
		const progress = study(5, () => 2);
		const again = Object.keys(progress.records).reduce(
			(p, id) => applyAnswer(p, id, true, 2),
			progress,
		);
		expect(reportOf(again)).toEqual(reportOf(progress));
	});

	test("学習した日の数が入った、前に配ったリンクも読める", () => {
		const query = new URLSearchParams("g=1234512345&p=50&d=3&t=all");
		const report = parseReport(query);
		expect(report?.percent).toBe(50);
		expect(report && statRows(report).map((row) => row.id)).toEqual([
			"percent",
		]);
	});

	test("リンクに載せて読み戻せる。形の違うものは読まない", () => {
		const report = reportOf(study(5, (i) => i % 6));
		if (!report) throw new Error("通知表ができていない");
		const url = at(reportPath(report));
		expect(parseReport(url.searchParams)).toEqual(report);
		for (const query of [
			"",
			"g=1234512345&p=50",
			"g=1234512345&p=50&t=toString",
			"g=1234512340&p=50&t=all",
			"g=123451234&p=50&t=all",
			"g=1234512345&p=101&t=all",
			"g=1234512345&p=<b>&t=all",
		]) {
			expect(parseReport(new URLSearchParams(query))).toBeUndefined();
		}
	});
});

const results = (count: number, step = 1) =>
	QUESTION_INDEX.filter((_, i) => i % step === 0)
		.slice(0, count)
		.map((q, i) => ({ questionId: q.id, correct: i % 3 !== 0 }));

describe("挑戦状", () => {
	test("10 問ならそのまま、同じ順で入る", () => {
		const all = results(10, 97);
		const challenge = createChallenge(all);
		expect(challenge?.questionIds).toEqual(all.map((r) => r.questionId));
		expect(challenge?.score).toBe(6);
	});

	test("多いときは、ジャンルが偏らないように 10 問を選び、その分の点を数える", () => {
		// 模試と同じく、10 ジャンルが順に 5 回出る
		const mock = [0, 1, 2, 3, 4].flatMap((n) =>
			EXAM_GENRE_IDS.map((genre) => ({
				questionId: `${genre}-00${n + 1}`,
				correct: n === 0 && genre !== "art",
			})),
		);
		const challenge = createChallenge(mock);
		expect(
			new Set(challenge?.questionIds.map((id) => metaById(id)?.genre)).size,
		).toBe(CHALLENGE_SIZE);
		expect(challenge?.score).toBe(9);
	});

	test("少なすぎるときは作らない", () => {
		expect(createChallenge(results(4))).toBeUndefined();
	});

	test("どの問題もリンクに載せて読み戻せる", () => {
		for (let i = 0; i + 10 <= QUESTION_INDEX.length; i += 10) {
			const questionIds = QUESTION_INDEX.slice(i, i + 10).map((q) => q.id);
			const url = at(challengePath({ questionIds, score: 7 }));
			expect(parseChallenge(url.searchParams)).toEqual({
				questionIds,
				score: 7,
			});
		}
	});

	test("配ったリンクは、あとから変わらない", () => {
		const url = at("/challenge?q=001101201301401&s=3");
		expect(parseChallenge(url.searchParams)?.questionIds).toEqual([
			"kotoba-001",
			"geo-history-001",
			"politics-economy-001",
			"society-001",
			"world-001",
		]);
	});

	test("形の違うリンクは読まない", () => {
		for (const query of [
			"",
			"q=001101201301401",
			"q=001101201301401&s=6",
			"q=001101201301&s=1",
			"q=001001001001001&s=1",
			"q=0011012013014&s=1",
			"q=0zz101201301401&s=1",
			"q=z01101201301401&s=1",
		]) {
			expect(parseChallenge(new URLSearchParams(query))).toBeUndefined();
		}
	});

	test("点を比べ、どちらの言語でも値を差し込む", () => {
		for (const copy of [getCopy("ja"), getCopy("en")]) {
			const { win, lose, draw } = copy.result;
			expect(compareScore(copy, 9, 8)).toBe(fill(win, { rival: 8 }));
			expect(compareScore(copy, 5, 8)).toBe(fill(lose, { rival: 8 }));
			expect(compareScore(copy, 8, 8)).toBe(draw);
			const text = challengeText(copy, [true, false, true], 1);
			expect(text).toContain("\n🟠⚪🟠\n");
			expect(text).not.toContain("{");
		}
	});
});

test("リンクを貼ったときに出る画像が、すべてそろっている", () => {
	const ten = QUESTION_INDEX.slice(0, 10).map((q) => q.id);
	const paths = [
		...Array.from({ length: CHALLENGE_SIZE + 1 }, (_, score) =>
			challengePath({ questionIds: ten, score }),
		),
		challengePath({ questionIds: ten.slice(0, 5), score: 1 }),
	];
	const images = paths
		.flatMap((path) => [path, localePath("en", path)])
		.map((path) => shareMeta(at(path))?.image ?? "なし");
	for (const image of [
		...images,
		ogImage("ja", "site"),
		ogImage("en", "site"),
		...["parts", ...TYPE_IDS].flatMap((name) =>
			[ogDir("ja"), ogDir("en")].map((dir) => `${dir}report/${name}.png`),
		),
	]) {
		expect(existsSync(join(import.meta.dir, "../../public", image))).toBe(true);
	}
	expect(shareMeta(at("/report"))).toBeUndefined();
});
