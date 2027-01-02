import { expect, test } from "bun:test";
import { parseMarkdown } from "./markdown";

test("表を、見出しと行に分ける", () => {
	expect(
		parseMarkdown(
			"前の文\n| 時間 | 話すこと |\n|---|:-:|\n| 2 分 | 始まり |\n\n後の文",
		),
	).toEqual([
		{ kind: "paragraph", text: "前の文" },
		{ kind: "table", head: ["時間", "話すこと"], rows: [["2 分", "始まり"]] },
		{ kind: "paragraph", text: "後の文" },
	]);
});

test("セルの中の縦棒と、数の合わない行を読む", () => {
	expect(
		parseMarkdown("| a | b |\n| - | - |\n| x \\| y | |\n| 1 |\n| 1 | 2 | 3 |"),
	).toEqual([
		{
			kind: "table",
			head: ["a", "b"],
			rows: [
				["x | y", ""],
				["1", ""],
				["1", "2"],
			],
		},
	]);
});

test("表ではない縦棒と区切り線は、そのまま読む", () => {
	expect(parseMarkdown("A | B のどちらか\n次の行")).toEqual([
		{ kind: "paragraph", text: "A | B のどちらか\n次の行" },
	]);
	expect(parseMarkdown("A | B\n\n---")).toEqual([
		{ kind: "paragraph", text: "A | B" },
		{ kind: "hr" },
	]);
});
