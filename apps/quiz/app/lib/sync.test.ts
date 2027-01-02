// 端末の側の同期を、本物の Worker につないで確かめる。

import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { Device, TestApp } from "../../workers/test/harness";
import type { Change } from "./changes";
import { DEFAULT_GOAL } from "./coach";
import { QUIZ_MODES, RULES } from "./progress";
import { goalStore, progressStore, sessionStore } from "./store";
import {
	commit,
	connect,
	pendingCount,
	signOut,
	sync,
	syncStore,
} from "./sync";

const A = "a@example.com";
const B = "b@example.com";

/** 端末 1 台分の localStorage と cookie */
class Phone extends Device {
	storage = new Map<string, string>();
	offline = false;
	/** 届いたあと、応答だけが失われる */
	loseResponse = false;

	/** これ以降の操作を、この端末でしたことにする */
	use() {
		Object.assign(globalThis, {
			localStorage: {
				getItem: (k: string) => this.storage.get(k) ?? null,
				setItem: (k: string, v: string) => this.storage.set(k, v),
				removeItem: (k: string) => this.storage.delete(k),
			},
			fetch: async (path: string, init?: RequestInit) => {
				if (this.offline) throw new TypeError("offline");
				const res = await this.request(path, init);
				if (this.loseResponse) throw new TypeError("connection lost");
				return res;
			},
		});
		return this;
	}

	async signIn(user: string) {
		this.use();
		await this.login(user);
		await connect();
	}
}

const answer = (questionId: string, correct = true): Change => ({
	type: "answer",
	questionId,
	correct,
	at: Date.now(),
	day: "2027-01-15",
});
const seen = () =>
	Object.fromEntries(
		Object.entries(progressStore.get().records).map(([k, r]) => [k, r.seen]),
	);

const realFetch = globalThis.fetch;
let app: TestApp;
let pc: Phone;
let phone: Phone;
beforeEach(() => {
	app = new TestApp();
	pc = new Phone(app);
	phone = new Phone(app);
});
afterEach(async () => {
	// 予約された送信が、次のテストに混ざらないようにする
	syncStore.set({ outbox: [] });
	globalThis.fetch = realFetch;
});

describe("ログインと同期", () => {
	test("ログインしていなければ、何も送らない", async () => {
		pc.use();
		commit(answer("art-001"));
		expect(await sync()).toBe(false);
		expect(seen()).toEqual({ "art-001": 1 });
		expect(app.study.objects.size).toBe(0);
	});

	test("ログインする前に 2 台で解いた成績が、どちらも残って両方に届く", async () => {
		pc.use();
		commit(answer("art-001"), answer("art-002"));
		await pc.signIn(A);
		phone.use();
		commit(answer("art-001"), {
			type: "goal",
			goal: { ...DEFAULT_GOAL, target: 400 },
		});
		await phone.signIn(A);
		expect(seen()).toEqual({ "art-001": 2, "art-002": 1 });

		pc.use();
		await sync();
		expect(seen()).toEqual({ "art-001": 2, "art-002": 1 });
		expect(goalStore.get().target).toBe(400);
	});

	test("前の版の画面が計算した予定は、次に開いたときにアカウントの成績で直す", async () => {
		await pc.signIn(A);
		commit(answer("art-001", false), answer("art-001"), answer("art-001"));
		await sync();
		const key = "hidoko-shinra:sync:v1";
		// 前の版は、同じ日の正解を 2 回と数え、計算の版を残していなかった
		const { rules: _, ...old } = JSON.parse(pc.storage.get(key) ?? "{}");
		pc.storage.set(key, JSON.stringify(old));
		const progress = progressStore.get();
		progressStore.set({
			...progress,
			records: {
				"art-001": { ...progress.records["art-001"], streak: 2 },
			},
		});
		await sync();
		expect(progressStore.get().records["art-001"].streak).toBe(1);
		expect(JSON.parse(pc.storage.get(key) ?? "{}").rules).toBe(RULES);
	});

	test("迷った末の正解は、別の端末でも間隔を延ばさない", async () => {
		await pc.signIn(A);
		const at = Date.now() - 2 * 24 * 60 * 60 * 1000;
		const before = { at, day: "2027-01-13" };
		commit(
			{ ...answer("art-001", false), ...before },
			{ ...answer("art-002", false), ...before },
			{ ...answer("art-001"), slow: true } as Change,
			answer("art-002"),
		);
		await sync();
		await phone.signIn(A);
		const { records } = progressStore.get();
		expect(records["art-001"].streak).toBe(1);
		expect(records["art-002"].streak).toBe(2);
	});

	test("通信が切れていた間の解答は、つながったときに 1 度だけ届く", async () => {
		await pc.signIn(A);
		pc.offline = true;
		commit(answer("art-001"));
		expect(await sync()).toBe(false);
		expect(seen()).toEqual({ "art-001": 1 });

		pc.offline = false;
		pc.loseResponse = true;
		expect(await sync()).toBe(false);
		pc.loseResponse = false;
		expect(await sync()).toBe(true);
		expect(seen()).toEqual({ "art-001": 1 });
		await phone.signIn(A);
		expect(seen()).toEqual({ "art-001": 1 });
	});

	test("模試のように一度にたくさん増えても、分けて全部届く", async () => {
		await pc.signIn(A);
		commit(...Array.from({ length: 250 }, (_, i) => answer(`art-${i}`)));
		await sync();
		expect(pendingCount(syncStore.get())).toBe(0);
		await phone.signIn(A);
		expect(Object.keys(seen())).toHaveLength(250);
	});

	test("ログインが切れても解き続けられ、ログインし直すと届く", async () => {
		await pc.signIn(A);
		app.idSite.access.clear();
		app.idSite.refresh.clear();
		commit(answer("art-001"));
		expect(await sync()).toBe(false);
		expect(syncStore.get().expired).toBe(true);
		commit(answer("art-002"));
		expect(await signOut()).toBe(false);
		await pc.signIn(A);
		expect(seen()).toEqual({ "art-001": 1, "art-002": 1 });
		expect(pendingCount(syncStore.get())).toBe(0);
	});

	test("ログアウトすると端末から消え、ログインし直すと戻る", async () => {
		await pc.signIn(A);
		commit(answer("art-001"));
		pc.offline = true;
		expect(await signOut()).toBe(false);
		expect(seen()).toEqual({ "art-001": 1 });
		pc.offline = false;
		expect(await signOut()).toBe(true);
		expect(seen()).toEqual({});
		await pc.signIn(A);
		expect(seen()).toEqual({ "art-001": 1 });
	});

	test("ログアウトを待つ間に別のタブで解いた分は、消さずに残す", async () => {
		await pc.signIn(A);
		const { fetch } = globalThis;
		globalThis.fetch = (async (path: string, init?: RequestInit) => {
			if (path === "/api/signout") commit(answer("art-001"));
			return fetch(path, init);
		}) as typeof globalThis.fetch;
		expect(await signOut()).toBe(false);
		expect(seen()).toEqual({ "art-001": 1 });
		expect(syncStore.get().expired).toBe(true);
	});

	test("別のアカウントに切り替えても、成績が混ざらない", async () => {
		await pc.signIn(A);
		pc.offline = true;
		commit(answer("art-001"));
		pc.offline = false;
		await pc.signIn(B);
		expect(seen()).toEqual({});
		commit(answer("art-002"));
		await sync();
		await pc.signIn(A);
		expect(seen()).toEqual({ "art-001": 1 });
	});

	test("記録を消すと、ほかの端末からも消える", async () => {
		await pc.signIn(A);
		commit(answer("art-001"));
		await sync();
		await phone.signIn(A);
		commit({ type: "reset" });
		await sync();
		pc.use();
		await sync();
		expect(seen()).toEqual({});
	});

	test("ほかのタブでアカウントが切り替わっていても、前の人の変更を混ぜない", async () => {
		await pc.signIn(A);
		commit(answer("art-001"));
		// ほかのタブでのログイン。この画面は、まだ A のつもりでいる
		await pc.login(B);
		await sync();
		expect(syncStore.get().owner?.email).toBe(B);
		expect(seen()).toEqual({});
		await phone.signIn(B);
		expect(seen()).toEqual({});

		await pc.signIn(A);
		expect(seen()).toEqual({ "art-001": 1 });
	});

	test("返事を待つ間に別のアカウントへ替わったら、前の人の成績を書かない", async () => {
		await phone.signIn(A);
		commit(answer("art-001"));
		await sync();

		await pc.signIn(B);
		const ofB = syncStore.get();
		syncStore.set({ owner: { id: `id-of-${A}`, email: A }, outbox: [] });
		await pc.login(A);
		const { fetch } = globalThis;
		globalThis.fetch = (async (path: string, init?: RequestInit) => {
			const res = await fetch(path, init);
			syncStore.set(ofB);
			return res;
		}) as typeof globalThis.fetch;
		await sync();
		expect(seen()).toEqual({});
		expect(syncStore.get()).toEqual(ofB);
	});

	test("サーバーの調子が悪い間は、ログアウトせず、成績も消さない", async () => {
		await pc.signIn(A);
		commit(answer("art-001"));
		const { fetch } = globalThis;
		for (const broken of ["/api/sync", "/api/signout"]) {
			globalThis.fetch = (async (path: string, init?: RequestInit) =>
				path === broken
					? Response.json({ error: "internal_error" }, { status: 500 })
					: fetch(path, init)) as typeof globalThis.fetch;
			expect(await signOut()).toBe(false);
			expect(seen()).toEqual({ "art-001": 1 });
			expect(syncStore.get().owner?.email).toBe(A);
			expect(pendingCount(syncStore.get())).toBe(
				broken === "/api/sync" ? 1 : 0,
			);
		}
		globalThis.fetch = (async () =>
			new Response("down", { status: 503 })) as unknown as typeof fetch;
		await expect(connect()).rejects.toThrow("503");
		expect(syncStore.get().expired).toBeFalsy();
	});

	test("しおりや目標だけを決めてからログインしても、アカウントに残る", async () => {
		pc.use();
		commit({ type: "bookmark", questionId: "art-001", on: true });
		await pc.signIn(A);
		await phone.signIn(A);
		expect(progressStore.get().bookmarks).toEqual(["art-001"]);

		const other = new Phone(app).use();
		commit({ type: "goal", goal: { ...DEFAULT_GOAL, daily: 10 } });
		await other.signIn(B);
		await new Phone(app).signIn(B);
		expect(goalStore.get().daily).toBe(10);
	});

	test("ログアウトした端末には、途中の出題も残らない", async () => {
		await pc.signIn(A);
		sessionStore.set({
			mode: "quick",
			items: [],
			index: 0,
			startedAt: 0,
			request: { mode: "quick", count: 10 },
		});
		await signOut();
		expect(sessionStore.get()).toBeUndefined();
		expect([...pc.storage.values()].join()).not.toContain(A);
	});
});

/** 種を決めた乱数。失敗したら、同じ種で何度でもやり直せる */
function randomOf(seed: number) {
	let a = seed;
	return () => {
		a = (a + 0x6d2b79f5) | 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
	};
}

// 2 台を、通信の切れや応答の失われ方も含めてでたらめに動かす。思い付かなかった順番でも、
// 解答が消えたり二重に数えられたりせず、最後に同じ成績になることを確かめる。
test.each(Array.from({ length: 40 }, (_, i) => i + 1))(
	"どんな順に解いて同期しても、2 台の成績がそろう（種 %i）",
	async (seed) => {
		const random = randomOf(seed);
		const pick = <T>(items: readonly T[]) =>
			items[Math.floor(random() * items.length)] as T;
		const ids = ["art-001", "art-002", "world-003"];
		const counts: Record<string, number> = {};
		const correct: Record<string, number> = {};
		let sessions = 0;

		const devices = [pc, phone];
		for (let step = 0; step < 40; step++) {
			const device = pick(devices);
			device.use();
			const roll = random();
			if (roll < 0.45) {
				const id = pick(ids);
				const isCorrect = random() < 0.5;
				counts[id] = (counts[id] ?? 0) + 1;
				correct[id] = (correct[id] ?? 0) + (isCorrect ? 1 : 0);
				commit({
					...answer(id, isCorrect),
					at: 1_800_000_000_000 + Math.floor(random() * 1e9),
				} as Change);
			} else if (roll < 0.55) {
				sessions += 1;
				commit({
					type: "session",
					session: {
						at: 1_800_000_000_000 + step,
						mode: pick(QUIZ_MODES),
						total: 10,
						correct: 5,
					},
				});
			} else if (roll < 0.65) {
				commit({
					type: "bookmark",
					questionId: pick(ids),
					on: random() < 0.6,
				});
			} else if (roll < 0.7) {
				commit({ type: "goal", goal: { ...DEFAULT_GOAL, daily: step + 1 } });
			} else if (roll < 0.75) {
				device.offline = !device.offline;
			} else if (roll < 0.8) {
				device.loseResponse = !device.loseResponse;
			} else if (roll < 0.85 && !device.offline && !device.loseResponse) {
				await device.signIn(A);
			} else {
				await sync();
			}
		}

		const states: unknown[] = [];
		for (const device of [...devices, ...devices]) {
			device.offline = false;
			device.loseResponse = false;
			await device.signIn(A);
			expect(pendingCount(syncStore.get())).toBe(0);
			states.push({ progress: progressStore.get(), goal: goalStore.get() });
		}
		expect(states[2]).toEqual(states[3]);
		expect(seen()).toEqual(counts);
		const { records, days, sessions: kept } = progressStore.get();
		expect(
			Object.fromEntries(
				Object.entries(records).map(([id, r]) => [id, r.correct]),
			),
		).toEqual(correct);
		expect(kept).toHaveLength(sessions);
		expect(
			Object.values(days ?? {}).reduce((sum, day) => sum + day.seen, 0),
		).toBe(Object.values(counts).reduce((sum, n) => sum + n, 0));
	},
);
