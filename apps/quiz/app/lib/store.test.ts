// 利用者の端末に残っている、前の版が保存した値。読めなくなると、成績が消えたように見える。

import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { DEFAULT_GOAL } from "./coach";
import { applyAnswer, dueAt, firstTryCorrect } from "./progress";
import { createStore, goalStore, progressStore, sessionStore } from "./store";
import { syncStore } from "./sync";

let saved: Map<string, string>;
const original = globalThis.localStorage;
beforeEach(() => {
	saved = new Map();
	use({
		getItem: (k) => saved.get(k) ?? null,
		setItem: (k, v) => void saved.set(k, v),
		removeItem: (k) => void saved.delete(k),
	});
});
afterEach(() => {
	Object.assign(globalThis, { localStorage: original });
});

function use(storage: Pick<Storage, "getItem" | "setItem" | "removeItem">) {
	Object.assign(globalThis, { localStorage: storage });
}
const put = (name: string, value: unknown) =>
	saved.set(`hidoko-shinra:${name}:v1`, JSON.stringify(value));

// 2026 年 12 月の、最初の版が保存した形。このあとに足した項目（days、first）がない
const OLD_RECORD = {
	seen: 3,
	correct: 2,
	streak: 1,
	missed: true,
	lastAt: 1_797_000_000_000,
};
const OLD_PROGRESS = {
	records: {
		"art-001": OLD_RECORD,
		"art-002": { ...OLD_RECORD, correct: 3, missed: false },
	},
	sessions: [{ at: 1_797_000_000_000, mode: "plan", total: 10, correct: 7 }],
	bookmarks: ["art-001"],
};

describe("前の版が保存した値", () => {
	test("保存する場所の名前を変えない", () => {
		progressStore.set({ records: {}, sessions: [], bookmarks: [] });
		goalStore.set(DEFAULT_GOAL);
		syncStore.set({ outbox: [] });
		sessionStore.set({
			mode: "quick",
			items: [],
			index: 0,
			startedAt: 0,
			request: { mode: "quick", count: 10 },
		});
		expect([...saved.keys()].sort()).toEqual([
			"hidoko-shinra:goal:v1",
			"hidoko-shinra:progress:v1",
			"hidoko-shinra:session:v1",
			"hidoko-shinra:sync:v1",
		]);
	});

	test("成績を読み、続きから解ける", () => {
		put("progress", OLD_PROGRESS);
		const progress = progressStore.get();
		expect(progress).toEqual(OLD_PROGRESS as never);
		expect(firstTryCorrect(progress.records["art-001"])).toBe(false);
		expect(firstTryCorrect(progress.records["art-002"])).toBe(true);
		expect(dueAt(progress.records["art-001"])).toBeDefined();

		const next = applyAnswer(progress, "art-001", true, 1_800_000_000_000);
		expect(next.records["art-001"]).toMatchObject({
			seen: 4,
			correct: 3,
			first: false,
		});
		progressStore.set(next);
		expect(
			JSON.parse(saved.get("hidoko-shinra:progress:v1") ?? "").records[
				"art-002"
			].seen,
		).toBe(3);
	});

	test("目標は、あとから足した項目を初めの値で補う", () => {
		put("goal", { target: 400 });
		expect(goalStore.get()).toEqual({ ...DEFAULT_GOAL, target: 400 });
	});

	test("途中の出題と、まだ送っていない変更を読む", () => {
		const session = {
			mode: "plan",
			items: [{ questionId: "art-001", options: ["a", "b", "c", "d"] }],
			startedAt: 1,
			index: 0,
			request: { mode: "plan", count: 10 },
		};
		put("session", session);
		expect(sessionStore.get()).toEqual(session as never);

		const outbox = [
			{
				owner: "user-1",
				change: { id: "change-0001", type: "reset" },
			},
		];
		put("sync", { owner: { id: "user-1", email: null }, outbox });
		expect(syncStore.get().outbox).toEqual(outbox as never);
	});
});

describe("壊れた値と、保存できない端末", () => {
	test.each([
		"",
		"{",
		"null",
		"1",
		"[]",
		'{"records":1}',
		'{"records":{},"sessions":[]}',
	])("%s は捨てて、初めの状態で開く", (raw) => {
		for (const name of ["progress", "goal", "session", "sync"]) {
			saved.set(`hidoko-shinra:${name}:v1`, raw);
		}
		expect(progressStore.get().records).toEqual({});
		expect(goalStore.get()).toMatchObject(DEFAULT_GOAL);
		expect(sessionStore.get()).toBeUndefined();
		expect(syncStore.get().outbox).toEqual([]);
	});

	test("保存が禁止されていても、開いている間は覚えている", () => {
		const refuse = () => {
			throw new Error("SecurityError");
		};
		use({ getItem: refuse, setItem: refuse, removeItem: refuse });
		const store = createStore("test", 0, Number);
		expect(store.get()).toBe(0);
		store.set(1);
		expect(store.get()).toBe(1);
	});

	test("いっぱいで保存できなくても、解いた分は画面から消えない", () => {
		saved.set("test", "1");
		use({
			getItem: (k) => saved.get(k) ?? null,
			setItem: () => {
				throw new Error("QuotaExceededError");
			},
			removeItem: () => {},
		});
		const store = createStore("test", 0, Number);
		store.set(2);
		expect(store.get()).toBe(2);
	});

	test("別のタブで変わった値を読み直す", () => {
		const store = createStore("test", 0, Number);
		store.set(1);
		saved.set("test", "5");
		expect(store.get()).toBe(5);
	});
});
