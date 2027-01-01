// 利用者の端末に残っている書きかけ。古い形や壊れた値でも、入力した文字を失わないこと。

import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { getCopy } from "~/copy";
import { parseDateValue } from "./date-value";
import { computeNextIssue, saveLastIssue } from "./issue-storage";
import { defaultsOf, hasStoredState, loadState, saveState } from "./storage";

const V4 = "hidoko-note-ogp:v4";
const V3 = "hidoko-note-ogp:v3";
const SAMPLE = getCopy("ja").sample;
const INITIAL = defaultsOf(SAMPLE);

const original = globalThis.window;
let saved: Map<string, string>;
beforeEach(() => {
	saved = new Map();
	use({
		getItem: (k) => saved.get(k) ?? null,
		setItem: (k, v) => void saved.set(k, v),
	});
});
afterEach(() => {
	Object.assign(globalThis, { window: original });
});
const use = (localStorage: Pick<Storage, "getItem" | "setItem">) =>
	Object.assign(globalThis, { window: { localStorage } });

const WRITTEN = {
	...INITIAL,
	title: "薪の割り方",
	issue: "042",
	date: "2027.1.1",
	brand: "火の通信",
	image: "data:image/png;base64,AAAA",
};

describe("書きかけ", () => {
	test("保存した値を読み戻す", () => {
		expect(hasStoredState()).toBe(false);
		saveState(WRITTEN);
		expect([...saved.keys()]).toEqual([V4]);
		expect(hasStoredState()).toBe(true);
		expect(loadState(SAMPLE)).toEqual(WRITTEN);
		expect(loadState(getCopy("en").sample)).toEqual(WRITTEN);
	});

	test("手を付けていない見本は、表示中の言語に替える", () => {
		saveState(INITIAL);
		const { title, brand } = getCopy("en").sample;
		expect(loadState(getCopy("en").sample)).toMatchObject({ title, brand });
	});

	test("前の版（v3）の文字と画像を引き継ぎ、前の保存も残す", () => {
		const { title, issue, date, brand, showMark, image } = WRITTEN;
		const old = JSON.stringify({
			title,
			issue,
			date,
			brand,
			showMark,
			image,
			titleSlot: "center",
			scrim: "left",
		});
		saved.set(V3, old);
		expect(hasStoredState()).toBe(true);
		expect(loadState(SAMPLE)).toEqual(WRITTEN);
		expect(saved.get(V3)).toBe(old);
		expect(JSON.parse(saved.get(V4) ?? "")).toEqual(WRITTEN);
	});

	test("読めない項目だけを初めの値にし、入力した文字は残す", () => {
		saved.set(
			V4,
			JSON.stringify({
				...WRITTEN,
				kumi: "gone",
				mode: 1,
				scrim: "x",
				image: "https://evil.example/a.png",
			}),
		);
		expect(loadState(SAMPLE)).toEqual({ ...WRITTEN, image: null });
	});

	test("壊れた値と、保存できない端末では、初めの値で開く", () => {
		for (const raw of ["", "{", "null", "1"]) {
			saved.set(V4, raw);
			expect(hasStoredState()).toBe(false);
			expect(loadState(SAMPLE)).toEqual(INITIAL);
		}
		const refuse = () => {
			throw new Error("SecurityError");
		};
		use({ getItem: refuse, setItem: refuse });
		expect(() => saveState(WRITTEN)).not.toThrow();
		expect(loadState(SAMPLE)).toEqual(INITIAL);
	});

	test("大きすぎる画像は保存せず、文字は保存する", () => {
		saveState({ ...WRITTEN, image: `data:image/png;${"A".repeat(1_500_000)}` });
		expect(loadState(SAMPLE)).toEqual({ ...WRITTEN, image: null });
	});
});

describe("次の号", () => {
	test.each([
		["013", "014"],
		["7", "8"],
		["099", "100"],
		["999", "1000"],
		["abc", "001"],
	])("%s の次は %s", (last, next) => {
		saveLastIssue(last);
		expect(computeNextIssue("001")).toBe(next);
	});
});

test.each([
	["2026.8.16", [2026, 8, 16]],
	["2026-08-16", [2026, 8, 16]],
	["2026.06", [2026, 6, 1]],
	["2024.2.29", [2024, 2, 29]],
	["2026.2.29", undefined],
	["2026.13.1", undefined],
	["きょう", undefined],
])("日付の %s を読む", (text, expected) => {
	const date = parseDateValue(text);
	expect(
		date && [date.getFullYear(), date.getMonth() + 1, date.getDate()],
	).toEqual(expected);
});
