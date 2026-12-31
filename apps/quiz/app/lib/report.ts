import { fill } from "app-kit/copy";
import type { Copy } from "~/copy";
import { examGenreOf } from "./coach";
import { EXAM_GENRE_IDS, type ExamGenreId } from "./genres";
import { firstTryCorrect, type Progress } from "./progress";
import type { QuestionMeta } from "./question-index";
import { longestStreak } from "./streak";

/** 教科に評価をつけるのに要る、初めて解いた問題の数 */
export const MIN_PER_SUBJECT = 5;

/** 5 段階の評価と、それに要る正答率。4 は知識検定の合格の基準（7 割）に合わせる */
const GRADE_FLOORS = [
	[5, 0.85],
	[4, 0.7],
	[3, 0.55],
	[2, 0.4],
] as const;

export const gradeOf = (rate: number) =>
	GRADE_FLOORS.find(([, floor]) => rate >= floor)?.[0] ?? 1;

/** 評価の最高と最低がこの差に収まり、平均が高ければ、得意な教科ではなく全体をほめる */
const EVEN_SPREAD = 1;
const EVEN_AVERAGE = 4;

/** 二つ名。言葉は app/copy の titles にある */
export const TYPE_IDS = [...EXAM_GENRE_IDS, "all"] as const;
export type TypeId = (typeof TYPE_IDS)[number];

const isTypeId = (value: string | null): value is TypeId =>
	TYPE_IDS.includes(value as TypeId);

/** 人に見せる通知表。リンクに載るのもこれだけ */
export interface Report {
	type: TypeId;
	/** 初めて解いたときの正答率（%） */
	percent: number;
	/** 本番の領域の順に並べた、5 段階の評価 */
	grades: number[];
	/** 一度でも解いた問題の数。前に配ったリンクにはない */
	studied?: number;
	/** 最も長く続いた日数。前に配ったリンクにはない */
	longest?: number;
}

export interface Subject {
	genre: ExamGenreId;
	seen: number;
	correct: number;
	/** 解いた数が足りなければ undefined */
	grade?: number;
}

/**
 * 教科ごとの成績。同じ問題を解き直して上がった分は数えず、初めて解いたときの正誤だけで決める。
 */
export function subjectsOf(
	questions: QuestionMeta[],
	progress: Progress,
): Subject[] {
	const subjects = EXAM_GENRE_IDS.map(
		(genre): Subject => ({ genre, seen: 0, correct: 0 }),
	);
	for (const q of questions) {
		const record = progress.records[q.id];
		const subject = subjects.find((s) => s.genre === examGenreOf(q));
		if (!record || !subject) continue;
		subject.seen += 1;
		if (firstTryCorrect(record)) subject.correct += 1;
	}
	return subjects.map((s) =>
		s.seen < MIN_PER_SUBJECT ? s : { ...s, grade: gradeOf(s.correct / s.seen) },
	);
}

/** 全教科に評価がつくまでに、あと何問要るか */
export const remainingCount = (subjects: Subject[]) =>
	subjects.reduce((sum, s) => sum + Math.max(0, MIN_PER_SUBJECT - s.seen), 0);

/** 全教科に評価がつくまでは undefined */
export function buildReport(
	subjects: Subject[],
	days: Progress["days"],
): Report | undefined {
	const grades = subjects.flatMap((s) => s.grade ?? []);
	if (grades.length < EXAM_GENRE_IDS.length) return undefined;
	const seen = subjects.reduce((sum, s) => sum + s.seen, 0);
	const correct = subjects.reduce((sum, s) => sum + s.correct, 0);
	const even =
		Math.max(...grades) - Math.min(...grades) <= EVEN_SPREAD &&
		averageGrade(grades) >= EVEN_AVERAGE;
	const best = subjects.reduce((a, b) =>
		b.correct / b.seen > a.correct / a.seen ? b : a,
	);
	return {
		type: even ? "all" : best.genre,
		percent: Math.round((correct / seen) * 100),
		grades,
		studied: seen,
		// 日付を残し始める前の記録だけなら、出さない
		longest: longestStreak(days) || undefined,
	};
}

export const averageGrade = (grades: number[]) =>
	grades.reduce((sum, g) => sum + g, 0) / grades.length;

/**
 * 評価の足りない教科の、まだ解いていない問題を選ぶ。教科を順に一巡させ、count 問まで。
 */
export function selectMissing(
	subjects: Subject[],
	questions: QuestionMeta[],
	progress: Progress,
	count: number,
	random = Math.random,
): string[] {
	const rows = subjects.map((s) => {
		const fresh = questions
			.filter((q) => q.genre === s.genre && !progress.records[q.id])
			.map((q) => ({ id: q.id, order: random() }))
			.sort((a, b) => a.order - b.order);
		return fresh.slice(0, Math.max(0, MIN_PER_SUBJECT - s.seen));
	});
	const picked: string[] = [];
	for (let round = 0; round < MIN_PER_SUBJECT; round++) {
		picked.push(...rows.flatMap((row) => row[round]?.id ?? []));
	}
	return picked.slice(0, count);
}

/** 通知表をリンクに載せる形 */
export function reportQuery(r: Report): string {
	const params = new URLSearchParams({
		g: r.grades.join(""),
		p: `${r.percent}`,
		t: r.type,
	});
	if (r.studied !== undefined) params.set("n", `${r.studied}`);
	if (r.longest !== undefined) params.set("s", `${r.longest}`);
	return params.toString();
}

export const reportPath = (r: Report) => `/report?${reportQuery(r)}`;

const parseCount = (value: string | null) =>
	/^[1-9]\d{0,3}$/.test(value ?? "") ? Number(value) : undefined;

/** リンクから通知表を読む。人が書き換えられる値なので、形が違えば undefined */
export function parseReport(params: URLSearchParams): Report | undefined {
	const g = params.get("g") ?? "";
	const p = params.get("p") ?? "";
	const type = params.get("t");
	const isValid =
		/^[1-5]{10}$/.test(g) && /^\d{1,3}$/.test(p) && Number(p) <= 100;
	return isValid && isTypeId(type)
		? {
				type,
				percent: Number(p),
				grades: [...g].map(Number),
				studied: parseCount(params.get("n")),
				longest: parseCount(params.get("s")),
			}
		: undefined;
}

export const reportText = (copy: Copy, r: Report) =>
	fill(copy.reportCard.text, { title: copy.titles[r.type] });
