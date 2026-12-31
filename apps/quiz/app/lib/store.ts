import { useEffect, useState, useSyncExternalStore } from "react";
import { DEFAULT_GOAL, type Goal } from "./coach";
import { EMPTY_PROGRESS, type Progress } from "./progress";
import type { QuizSession } from "./quiz";

/** 描いたあとに保存する値。画面が閉じるか隠れるときは、待たずに保存する */
const unsaved = new Set<() => void>();
let scheduled = false;

function flush() {
	scheduled = false;
	const saves = [...unsaved];
	unsaved.clear();
	for (const save of saves) save();
}

if (typeof document !== "undefined") {
	window.addEventListener("pagehide", flush);
	document.addEventListener("visibilitychange", () => {
		if (document.hidden) flush();
	});
}

/** 成績が増えると保存に時間がかかるので、押した結果を先に見せる。隠れた画面は描かれないので、すぐに保存する */
function saveAfterPaint(save: () => void) {
	if (typeof document === "undefined" || document.hidden) return save();
	unsaved.add(save);
	if (scheduled) return;
	scheduled = true;
	requestAnimationFrame(() => setTimeout(flush));
}

/**
 * localStorage に置く値を、画面の間で共有する小さなストア。
 * prerender と hydration の間は initial を返し、終わってから保存した値に切り替わる。
 */
export function createStore<T>(
	key: string,
	initial: T,
	parse: (value: unknown) => T,
) {
	const listeners = new Set<() => void>();
	let cache: { raw: string | null; value: T } | undefined;
	let changed: { value: T } | undefined;

	const read = (): T => {
		if (changed) return changed.value;
		let raw: string | null = null;
		try {
			raw = localStorage.getItem(key);
		} catch {
			// 保存が禁止された環境では、開いている間だけ覚える
			return cache?.value ?? initial;
		}
		if (cache && cache.raw === raw) return cache.value;
		let value = initial;
		try {
			if (raw !== null) value = parse(JSON.parse(raw));
		} catch {
			// 壊れた値は捨てて、初めの状態に戻す
		}
		cache = { raw, value };
		return value;
	};

	const notify = () => {
		for (const l of listeners) l();
	};

	const save = () => {
		if (!changed) return;
		const { value } = changed;
		changed = undefined;
		const raw = JSON.stringify(value) ?? null;
		try {
			if (raw === null) localStorage.removeItem(key);
			else localStorage.setItem(key, raw);
			cache = { raw, value };
		} catch {
			let current: string | null = null;
			try {
				current = localStorage.getItem(key);
			} catch {
				// 読めない環境では read が cache の値を返す
			}
			cache = { raw: current, value };
		}
	};

	const set = (value: T) => {
		changed = { value };
		saveAfterPaint(save);
		notify();
	};

	const subscribe = (listener: () => void) => {
		const onStorage = (e: StorageEvent) => {
			if (e.key === key || e.key === null) listener();
		};
		listeners.add(listener);
		window.addEventListener("storage", onStorage);
		return () => {
			listeners.delete(listener);
			window.removeEventListener("storage", onStorage);
		};
	};

	return {
		get: read,
		set,
		update: (fn: (value: T) => T) => set(fn(read())),
		use: () => useSyncExternalStore(subscribe, read, () => initial),
	};
}

const isObject = (v: unknown): v is Record<string, unknown> =>
	typeof v === "object" && v !== null;

// 画面に出ない名前なので、URL とアプリの名前を変えてもキーは変えない。変えると成績が消えたように見える
export const progressStore = createStore<Progress>(
	"hidoko-shinra:progress:v1",
	EMPTY_PROGRESS,
	(v) =>
		isObject(v) &&
		isObject(v.records) &&
		Array.isArray(v.sessions) &&
		Array.isArray(v.bookmarks)
			? (v as unknown as Progress)
			: EMPTY_PROGRESS,
);

/** 途中の出題。アプリを閉じても続きから解けるように残す */
export const sessionStore = createStore<QuizSession | undefined>(
	"hidoko-shinra:session:v1",
	undefined,
	(v) =>
		isObject(v) && Array.isArray(v.items)
			? (v as unknown as QuizSession)
			: undefined,
);

export const goalStore = createStore<Goal>(
	"hidoko-shinra:goal:v1",
	DEFAULT_GOAL,
	(v) =>
		isObject(v) ? { ...DEFAULT_GOAL, ...(v as Partial<Goal>) } : DEFAULT_GOAL,
);

const noop = () => () => {};

/** hydration が済み、保存した値を読めるようになったか */
export const useHydrated = () =>
	useSyncExternalStore(
		noop,
		() => true,
		() => false,
	);

/** 今の時刻。1 分ごとと、画面に戻ったときに更新する。開いたまま復習の時期が来ても件数が変わるようにする */
export function useNow() {
	const [now, setNow] = useState(() => Date.now());
	useEffect(() => {
		const update = () => {
			if (!document.hidden) setNow(Date.now());
		};
		const timer = setInterval(update, 60_000);
		document.addEventListener("visibilitychange", update);
		return () => {
			clearInterval(timer);
			document.removeEventListener("visibilitychange", update);
		};
	}, []);
	return now;
}
