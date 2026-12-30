import { examGenreOf } from "./coach";
import { EXAM_GENRE_IDS, type ExamGenreId, genreById } from "./genres";
import { firstTryCorrect, type Progress } from "./progress";
import type { QuestionMeta } from "./question-index";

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

export const TYPES = {
	kotoba: "ことばの使い手",
	"geo-history": "時代をめぐる旅人",
	"politics-economy": "しくみの読み手",
	society: "社会の観察者",
	world: "世界を見渡す人",
	science: "自然の探究者",
	life: "暮らしの知恵者",
	sports: "名勝負の語り部",
	art: "美の案内人",
	culture: "流行の目利き",
	all: "10教科の万能選手",
} satisfies Record<ExamGenreId | "all", string>;

export type TypeId = keyof typeof TYPES;

const isTypeId = (value: string | null): value is TypeId =>
	value !== null && Object.hasOwn(TYPES, value);

/** 人に見せる通知表。リンクに載るのもこれだけ */
export interface Report {
	type: TypeId;
	/** 初めて解いたときの正答率（%） */
	percent: number;
	/** 本番の領域の順に並べた、5 段階の評価 */
	grades: number[];
	/** 学習した日の数。日ごとの記録がなければ 0 */
	days: number;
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
	days: number,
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
		days,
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

export const reportPath = (r: Report) =>
	`/report?g=${r.grades.join("")}&p=${r.percent}&d=${r.days}&t=${r.type}`;

/** リンクから通知表を読む。人が書き換えられる値なので、形が違えば undefined */
export function parseReport(params: URLSearchParams): Report | undefined {
	const g = params.get("g") ?? "";
	const p = params.get("p") ?? "";
	const d = params.get("d") ?? "";
	const type = params.get("t");
	const isValid =
		/^[1-5]{10}$/.test(g) &&
		/^\d{1,3}$/.test(p) &&
		Number(p) <= 100 &&
		/^\d{1,4}$/.test(d);
	return isValid && isTypeId(type)
		? { type, percent: Number(p), grades: [...g].map(Number), days: Number(d) }
		: undefined;
}

/** 評価のいちばん高い教科といちばん低い教科から作る、一言の所見 */
export function remark({ grades }: Report): string {
	const max = Math.max(...grades);
	const min = Math.min(...grades);
	const names = (grade: number) =>
		EXAM_GENRE_IDS.filter((_, i) => grades[i] === grade)
			.slice(0, 2)
			.map((id) => genreById(id).name)
			.join("と");
	return max === min
		? "どの教科も同じ力で、偏りがありません。"
		: `${names(max)}が得意で、${names(min)}に伸びしろがあります。`;
}

export const reportText = (r: Report) =>
	`教養の通知表は「${TYPES[r.type]}」でした。\n初見の正答率は${r.percent}%。${remark(r)}\n#教養クイズ`;
