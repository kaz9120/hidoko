import {
	existsSync,
	mkdirSync,
	readdirSync,
	readFileSync,
	renameSync,
	writeFileSync,
} from "node:fs";
import { basename, join } from "node:path";

export interface StoredImage {
	/** 元のファイルの名前（Wikimedia Commons） */
	file: string;
	width: number;
	height: number;
	/** 答えを明かさない、画像の説明 */
	alt: string;
	author: string;
	license: string;
	licenseUrl?: string;
}

export interface StoredQuestion {
	id: string;
	topic: string;
	level: number;
	question: string;
	answer: string;
	distractors: string[];
	explanation: string;
	article: string;
	evidence: string;
	related: string[];
	image?: StoredImage;
}

const DATA_DIR = join(import.meta.dir, "../app/data/questions");
export const DRAFT_DIR = join(import.meta.dir, "../.drafts");
export const IMAGE_DIR = join(import.meta.dir, "../public/images");

const pathOf = (genre: string) => join(DATA_DIR, `${genre}.json`);

export const storedGenres = () =>
	readdirSync(DATA_DIR)
		.filter((f) => f.endsWith(".json"))
		.map((f) => f.replace(/\.json$/, ""));

export const readGenre = (genre: string): StoredQuestion[] =>
	existsSync(pathOf(genre))
		? JSON.parse(readFileSync(pathOf(genre), "utf8"))
		: [];

const INDEX_PATH = join(DATA_DIR, "../question-index.json");

/** 画面が本文を読まずに集計と出題ができるように、分野と難しさだけを並べた索引を作る */
export function writeIndex() {
	const index = Object.fromEntries(
		storedGenres().map((g) => {
			const questions = readGenre(g);
			return [
				g,
				{
					topics: questions.map((q) => q.topic).join(""),
					levels: questions.map((q) => q.level).join(""),
				},
			];
		}),
	);
	writeFileSync(INDEX_PATH, `${JSON.stringify(index, null, "\t")}\n`);
}

export function writeGenre(genre: string, questions: StoredQuestion[]) {
	writeFileSync(pathOf(genre), `${JSON.stringify(questions, null, "\t")}\n`);
	writeIndex();
}

/** 下書きを imported/ へ移す。二重に足さないように、問題データに書く前に呼ぶ */
export function archiveDraft(path: string) {
	const dir = join(DRAFT_DIR, "imported");
	mkdirSync(dir, { recursive: true });
	renameSync(path, join(dir, `${Date.now()}-${basename(path)}`));
}

export const readAll = () => storedGenres().flatMap(readGenre);

/** 通信しなくても分かる誤りを調べる */
export function findProblems(genre: string): string[] {
	return readGenre(genre).flatMap((q, i) => {
		const problems: string[] = [];
		// 番号は成績の保存に使うので、途中を抜いたり入れ替えたりしない
		const expected = `${genre}-${String(i + 1).padStart(3, "0")}`;
		if (q.id !== expected) problems.push(`正しい id は ${expected}`);
		if (
			q.distractors.length !== 3 ||
			new Set([q.answer, ...q.distractors]).size !== 4
		)
			problems.push("選択肢が 4 つそろっていない");
		if (q.image) {
			if (!existsSync(join(IMAGE_DIR, `${q.id}.webp`)))
				problems.push("画像がない");
			if (!q.image.author || !q.image.license)
				problems.push("画像の作者かライセンスがない");
		}
		return problems.map((p) => `${q.id}: ${p}`);
	});
}

export type Draft = Omit<StoredQuestion, "id"> & {
	genre: string;
	line: number;
	source: string;
};

export const COLUMNS = 11;

/** 下書き（1 行 1 問、`|` 区切りの 11 列）を読む。形の崩れた行は problems に入れる */
export function parseDraft(source: string, genre: string) {
	const drafts: Draft[] = [];
	const problems: string[] = [];
	const lines = readFileSync(source, "utf8").trimEnd().split("\n");
	lines.forEach((text, i) => {
		const line = i + 1;
		const cells = text.split("|").map((c) => c.trim());
		if (cells.length !== COLUMNS) {
			problems.push(
				`${line}行: ${cells.length} 列ある（正しくは ${COLUMNS} 列）`,
			);
			return;
		}
		const [
			topic,
			level,
			question,
			answer,
			d1,
			d2,
			d3,
			explanation,
			article,
			evidence,
			related,
		] = cells;
		if (cells.some((c) => c === "")) problems.push(`${line}行: 空の列がある`);
		drafts.push({
			genre,
			line,
			source,
			topic,
			level: Number(level),
			question,
			answer,
			distractors: [d1, d2, d3],
			explanation,
			article,
			evidence,
			related: related
				.split(",")
				.map((r) => r.trim())
				.filter(Boolean),
		});
	});
	return { drafts, problems };
}
