import { fill } from "app-kit/copy";
import type { Copy } from "~/copy";
import { GENRE_IDS, type GenreId } from "./genres";
import { metaById } from "./question-index";

/** 挑戦状に入れる問題の数。これより多く解いたときは、この数だけ選ぶ */
export const CHALLENGE_SIZE = 10;
/** これより少ない問題では、挑戦状にしない */
const MIN_SIZE = 5;

/** 解いた問題と点を、ほかの人に同じ問題で試してもらうためのもの */
export interface Challenge {
	questionIds: string[];
	/** 送った人の正解数 */
	score: number;
}

/**
 * 解いた問題から挑戦状を作る。多いときは、ジャンルが偏らないように 1 問ずつ順に選び、
 * 点もその問題の分だけを数える。
 */
export function createChallenge(
	results: { questionId: string; correct: boolean }[],
): (Challenge & { marks: boolean[] }) | undefined {
	const known = results.filter((r) => metaById(r.questionId));
	if (known.length < MIN_SIZE) return undefined;
	const countByGenre = new Map<string, number>();
	const picked = known
		.map((r, position) => {
			const genre = metaById(r.questionId)?.genre ?? "";
			const round = countByGenre.get(genre) ?? 0;
			countByGenre.set(genre, round + 1);
			return { ...r, position, round };
		})
		.sort((a, b) => a.round - b.round || a.position - b.position)
		.slice(0, CHALLENGE_SIZE)
		.sort((a, b) => a.position - b.position);
	const marks = picked.map((r) => r.correct);
	return {
		questionIds: picked.map((r) => r.questionId),
		score: marks.filter(Boolean).length,
		marks,
	};
}

// 問題 1 問を 3 文字にする。1 文字目は GENRE_IDS の順番、残りは番号（どちらも 36 進）。
// 配ったリンクが別の問題にならないよう、GENRE_IDS に足すときは末尾に足す。
const encodeId = (id: string) => {
	const cut = id.lastIndexOf("-");
	const genre = GENRE_IDS.indexOf(id.slice(0, cut) as GenreId);
	const number = Number(id.slice(cut + 1));
	return genre.toString(36) + number.toString(36).padStart(2, "0");
};

const decodeId = (code: string) => {
	const genre = GENRE_IDS[Number.parseInt(code[0], 36)];
	const number = Number.parseInt(code.slice(1), 36);
	return `${genre}-${String(number).padStart(3, "0")}`;
};

export const challengePath = (c: Challenge) =>
	`/challenge?q=${c.questionIds.map(encodeId).join("")}&s=${c.score}`;

/** リンクから挑戦状を読む。人が書き換えられる値なので、形が違えば undefined */
export function parseChallenge(params: URLSearchParams): Challenge | undefined {
	const q = params.get("q") ?? "";
	const s = params.get("s") ?? "";
	if (!/^(?:[0-9a-z]{3})+$/.test(q) || !/^\d{1,2}$/.test(s)) return undefined;
	const questionIds = (q.match(/.{3}/g) ?? []).map(decodeId);
	const score = Number(s);
	const isValid =
		questionIds.length >= MIN_SIZE &&
		questionIds.length <= CHALLENGE_SIZE &&
		new Set(questionIds).size === questionIds.length &&
		questionIds.every((id) => metaById(id)) &&
		score <= questionIds.length;
	return isValid ? { questionIds, score } : undefined;
}

/** 挑戦状を送った人の点と比べた結果 */
export function compareScore(copy: Copy, own: number, rival: number): string {
	const text = copy.result;
	if (own === rival) return text.draw;
	return fill(own > rival ? text.win : text.lose, {
		points: Math.abs(own - rival),
	});
}

export function challengeText(copy: Copy, marks: boolean[], rival?: number) {
	const values = {
		score: marks.filter(Boolean).length,
		total: marks.length,
		marks: marks.map((m) => (m ? "🟠" : "⚪")).join(""),
	};
	return rival === undefined
		? fill(copy.challenge.text, values)
		: fill(copy.challenge.textVersus, { ...values, rival });
}
