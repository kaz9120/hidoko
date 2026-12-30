// 端末の側の同期を、本物の Worker につないで確かめる。

import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { Device, TestApp } from "../../workers/test/harness";
import type { Change } from "./changes";
import { DEFAULT_GOAL } from "./coach";
import { goalStore, progressStore } from "./store";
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
});
