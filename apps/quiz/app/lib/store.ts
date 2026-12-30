import { useEffect, useState, useSyncExternalStore } from "react";
import { DEFAULT_GOAL, type Goal } from "./coach";
import { EMPTY_PROGRESS, type Progress } from "./progress";
import type { QuizSession } from "./quiz";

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

	const read = (): T => {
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

	const set = (value: T) => {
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
