// 公開している問題データの形。出典との照合は通信が要るので、verify-questions.ts でする。

import { expect, test } from "bun:test";
import { readdirSync } from "node:fs";
import { GENRE_IDS } from "../app/lib/genres";
import { isLevel } from "../app/lib/question-index";
import {
	findProblems,
	IMAGE_DIR,
	readAll,
	storedGenres,
} from "./question-files";

test("どのジャンルの問題も、画面が読む一覧に入っている", () => {
	expect(storedGenres().sort()).toEqual([...GENRE_IDS].sort());
});

test("どの問題も、番号、選択肢、画像がそろっている", () => {
	expect(storedGenres().flatMap(findProblems)).toEqual([]);
});

test("どの問題も、文が空でなく、難しさが決まっている", () => {
	const broken = readAll().filter(
		(q) =>
			!isLevel(q.level) ||
			[q.question, q.answer, ...q.distractors, q.explanation, q.article].some(
				(text) => typeof text !== "string" || text.trim() !== text || !text,
			),
	);
	expect(broken.map((q) => q.id)).toEqual([]);
});

test("同じ問題が 2 つ入っていない", () => {
	const seen = new Map<string, string>();
	const twice = readAll().flatMap((q) => {
		const key = `${q.question}${q.image?.file ?? ""}`;
		const first = seen.get(key);
		seen.set(key, q.id);
		return first ? [`${first} と ${q.id}`] : [];
	});
	expect(twice).toEqual([]);
});

test("使っていない画像が残っていない", () => {
	const used = new Set(readAll().flatMap((q) => (q.image ? [q.id] : [])));
	const files = readdirSync(IMAGE_DIR).filter((f) => f.endsWith(".webp"));
	expect(files.filter((f) => !used.has(f.replace(".webp", "")))).toEqual([]);
});
