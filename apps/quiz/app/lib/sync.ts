import {
	type Account,
	applyChange,
	type Change,
	EMPTY_STATE,
	MAX_CHANGES,
	type SentChange,
	type StudyState,
	type SyncResponse,
} from "./changes";
import { DEFAULT_GOAL } from "./coach";
import { createStore, goalStore, progressStore, sessionStore } from "./store";

/**
 * ログインしている間、成績をアカウントと同期する。ログインしていなければ、何も送らない。
 *
 * 端末の成績は「最後に受け取ったアカウントの成績」に「まだ送っていない変更」を当てたもの。
 * 変更はその場で端末に当て、送れるときにまとめて送るので、通信が切れていても解ける。
 */
interface SyncState {
	/** 端末の成績の持ち主。ログインしたことがなければ undefined */
	owner?: Account;
	/** ログインが切れていて、もう一度ログインするまで送れない */
	expired?: boolean;
	/** 端末に当てたアカウントの成績の版。undefined なら全体を受け取り直す */
	revision?: number;
	/** 端末の成績を計算したときの RULES */
	rules?: number;
	syncedAt?: number;
	/** まだ送っていない変更。別のアカウントに切り替えても混ざらないように、持ち主を付ける */
	outbox: { owner: string; change: SentChange }[];
}

/**
 * 解答から復習の予定を決める計算の版。計算を変えたら増やす。
 * 前の版の画面が計算した予定は、サーバーとずれたまま残るので、全体を 1 度受け取り直す。
 */
const RULES = 2;
const SEND_DELAY = 2000;
/** ページを閉じたあとも送り終える fetch（keepalive）に載せられる大きさ */
const KEEPALIVE_LIMIT = 60_000;

export const syncStore = createStore<SyncState>(
	"hidoko-shinra:sync:v1",
	{ outbox: [], rules: RULES },
	(v) => {
		const state = v as SyncState | null;
		if (!Array.isArray(state?.outbox)) return { outbox: [], rules: RULES };
		return state.rules === RULES
			? state
			: { ...state, revision: undefined, rules: RULES };
	},
);

const readState = (): StudyState => {
	const goal = goalStore.get();
	const isDefault = JSON.stringify(goal) === JSON.stringify(DEFAULT_GOAL);
	return { progress: progressStore.get(), goal: isDefault ? null : goal };
};

const writeState = (next: StudyState) => {
	const current = readState();
	if (next.progress !== current.progress) progressStore.set(next.progress);
	if (next.goal !== current.goal) goalStore.set(next.goal ?? DEFAULT_GOAL);
};

const pendingOf = (state: SyncState) =>
	state.outbox.flatMap((o) => (o.owner === state.owner?.id ? [o.change] : []));

/** まだ送っていない変更の数 */
export const pendingCount = (state: SyncState) => pendingOf(state).length;

const enqueue = (state: SyncState, changes: Change[]): SyncState => {
	const owner = state.owner?.id;
	if (owner === undefined) return state;
	return {
		...state,
		outbox: [
			...state.outbox,
			...changes.map((change) => ({
				owner,
				change: { ...change, id: crypto.randomUUID() },
			})),
		],
	};
};

let timer: ReturnType<typeof setTimeout> | undefined;

/** 成績や目標を変える。ログインしていれば、少し待ってからまとめて送る */
export function commit(...changes: Change[]) {
	if (syncStore.get().owner) {
		syncStore.update((s) => enqueue(s, changes));
		clearTimeout(timer);
		timer = setTimeout(sync, SEND_DELAY);
	}
	writeState(changes.reduce(applyChange, readState()));
}

/** 端末の成績を、ログインしたアカウントのものにする */
function adopt(account: Account) {
	const state = syncStore.get();
	if (state.owner?.id === account.id) {
		syncStore.set({ ...state, owner: account, expired: false });
		return;
	}
	const next = { owner: account, outbox: state.outbox, rules: RULES };
	if (state.owner) {
		// 前の持ち主の成績を、別のアカウントに混ぜない。送っていない変更は outbox に残る
		syncStore.set(next);
		clearDevice();
		return;
	}
	// ログインする前の成績は、アカウントの成績に足す
	const local = readState();
	const isEmpty =
		local.goal === null &&
		Object.keys(local.progress.records).length === 0 &&
		local.progress.bookmarks.length === 0;
	syncStore.set(isEmpty ? next : enqueue(next, [{ type: "import", ...local }]));
}

function clearDevice() {
	writeState(EMPTY_STATE);
	sessionStore.set(undefined);
}

const post = (path: string, body: unknown) => {
	const text = JSON.stringify(body);
	return fetch(path, {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: text,
		keepalive: text.length < KEEPALIVE_LIMIT,
	});
};

/** ログイン中のアカウント。ログインしていなければ null */
async function fetchAccount(): Promise<Account | null> {
	const res = await fetch("/api/me");
	if (!res.ok) throw new Error(`/api/me: ${res.status}`);
	return ((await res.json()) as { account: Account | null }).account;
}

/** 送っていない変更を送り、ほかの端末の変更を受け取る */
async function exchange(): Promise<void> {
	for (;;) {
		const before = syncStore.get();
		const { owner } = before;
		if (!owner || before.expired) return;
		const changes = pendingOf(before).slice(0, MAX_CHANGES);
		const res = await post("/api/sync", {
			accountId: owner.id,
			revision: before.revision,
			changes,
		});
		if (res.status === 401) {
			syncStore.update((s) => ({ ...s, expired: true }));
			return;
		}
		if (res.status === 409) {
			// 別のタブで、別のアカウントに切り替わっている
			const account = await fetchAccount();
			if (account && account.id !== owner.id) {
				adopt(account);
				continue;
			}
		}
		if (!res.ok) throw new Error(`/api/sync: ${res.status}`);
		const { revision, state } = (await res.json()) as SyncResponse;

		// 待っている間に増えた変更は残す
		const sent = new Set(changes.map((c) => c.id));
		const now = syncStore.get();
		if (now.owner?.id !== owner.id) return;
		const next: SyncState = {
			...now,
			revision,
			syncedAt: Date.now(),
			outbox: now.outbox.filter((o) => !sent.has(o.change.id)),
		};
		if (state) writeState(pendingOf(next).reduce(applyChange, state));
		syncStore.set(next);
		if (pendingCount(next) === 0) return;
	}
}

/** 複数のタブが同時に動くと、受け取った成績と版がずれるので、1 つずつ動かす */
const locked = <T>(run: () => Promise<T>): Promise<T> =>
	navigator.locks
		? (navigator.locks.request("hidoko-shinra:sync", run) as Promise<T>)
		: run();

/** 同期できたら true。失敗しても変更は残り、次の機会に送る */
export async function sync(): Promise<boolean> {
	if (!syncStore.get().owner) return false;
	try {
		await locked(exchange);
		return !syncStore.get().expired;
	} catch {
		return false;
	}
}

/** ログインしているかをサーバーに確かめる。ログイン中なら、端末の成績をつなぐ */
export async function connect(): Promise<Account | null> {
	const account = await fetchAccount();
	await locked(async () => {
		if (account) adopt(account);
		else if (syncStore.get().owner) {
			syncStore.update((s) => ({ ...s, expired: true }));
		}
	});
	if (account) await sync();
	return account;
}

/**
 * ログアウトし、この端末から成績を消す。成績はアカウントに残る。
 * 送れていない変更があるときは、失われないようにログアウトせず false を返す。
 */
export async function signOut(): Promise<boolean> {
	// ログインが切れていれば、端末から消すだけでよい
	if (!syncStore.get().expired && !(await sync())) return false;
	return locked(async () => {
		if (pendingCount(syncStore.get()) > 0) return false;
		const res = await post("/api/signout", {}).catch(() => undefined);
		if (!res?.ok) return false;
		if (pendingCount(syncStore.get()) > 0) {
			// 待っている間に、別のタブで解いていた
			syncStore.update((s) => ({ ...s, expired: true }));
			return false;
		}
		syncStore.update((s) => ({ outbox: s.outbox, rules: RULES }));
		clearDevice();
		return true;
	});
}

/** 開いたとき、戻ってきたとき、通信が戻ったときに同期する */
export function startSync() {
	const onVisibility = () => {
		clearTimeout(timer);
		sync();
	};
	sync();
	document.addEventListener("visibilitychange", onVisibility);
	window.addEventListener("online", sync);
	return () => {
		document.removeEventListener("visibilitychange", onVisibility);
		window.removeEventListener("online", sync);
	};
}
