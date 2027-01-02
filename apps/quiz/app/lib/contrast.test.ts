import { describe, expect, test } from "bun:test";
import { contrast } from "./contrast";

const question = {
	distractors: ["寝殿造", "書院造", "権現造"],
	explanation:
		"柱を使わず壁で支える。寝殿造は平安貴族の住まい、書院造は床の間をもつ武家の住宅、権現造は神社の様式。",
};

describe("間違えた答えの説明", () => {
	test("解説から、選んだ答えの分だけを抜き出す", () => {
		expect(contrast(question, "書院造")).toEqual({
			note: "床の間をもつ武家の住宅",
			rest: "柱を使わず壁で支える。",
		});
	});

	test("「わからない」と、説明のない答えでは、解説をそのまま見せる", () => {
		const whole = { rest: question.explanation };
		expect(contrast(question, null)).toEqual(whole);
		expect(contrast({ ...question, distractors: ["校倉"] }, "校倉")).toEqual(
			whole,
		);
	});

	test.each([
		"カワセミの色。寝殿造はその弟子が建てた建物。",
		"カワセミの色。寝殿造は無差別の愛と非攻を、書院造は性善説を説いた。",
		"寝殿造は平安貴族の住まい。",
		"カワセミの色。寝殿造は裁判所が持ち、書院造は国会が持つ。",
		"カワセミの色。寝殿造はいずれも平安時代の建物。",
		"カワセミの色。寝殿造は白川、書院造は黒川が設計した。",
		"カワセミの色。寝殿造はモーニング娘。、書院造はHANAを手がける。",
	])(
		"抜くと意味が通らない説明や、正解の説明がない解説は分けない: %s",
		(explanation) => {
			expect(contrast({ ...question, explanation }, "寝殿造")).toEqual({
				rest: explanation,
			});
		},
	);
});
