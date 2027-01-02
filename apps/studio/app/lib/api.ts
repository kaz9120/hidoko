// Worker の API の呼び出しと、読んだものの覚え。

import { useCallback, useEffect, useSyncExternalStore } from "react";
import type { Copy } from "~/copy";
import type {
	PlanDetail,
	SharedTheme,
	TextFile,
	ThemeItem,
	WorkDetail,
	WorkItem,
} from "../../workers/api";

export type {
	PlanDetail,
	SharedTheme,
	TextFile,
	ThemeItem,
	WorkDetail,
	WorkItem,
};

export const WORKS = "/api/works";
export const THEMES = "/api/themes";

export class ApiError extends Error {
	constructor(
		/** つながらなかったときは 0 */
		readonly status: number,
		readonly code: string,
		readonly detail = "",
	) {
		super(`${status} ${code}`);
	}
}

export async function call<T = void>(
	method: string,
	path: string,
	body?: unknown,
): Promise<T> {
	const raw = typeof body === "string" || body instanceof Blob;
	const res = await fetch(path, {
		method,
		body: raw || body === undefined ? (body as BodyInit) : JSON.stringify(body),
	}).catch(() => {
		throw new ApiError(0, "offline");
	});
	const json = res.status === 204 ? null : await res.json().catch(() => null);
	if (res.ok) return json as T;
	const error = json as { error?: string; detail?: string } | null;
	throw new ApiError(res.status, error?.error ?? "unknown", error?.detail);
}

export const errorText = ({ errors }: Copy, error: unknown) =>
	error instanceof ApiError
		? error.status === 0
			? errors.offline
			: error.status === 404
				? errors.workNotFound
				: error.status === 507
					? errors.storageFull
					: errors.default
		: errors.default;

interface Entry {
	data?: unknown;
	error?: unknown;
	/** 読んでいる途中のもの。同じものを同時に 2 回読まない */
	loading?: Promise<void>;
}

/** 前に読んだもの。開き直したときは、これを見せてから読み直す */
const entries = new Map<string, Entry>();
const listeners = new Set<() => void>();
const NONE: Entry = {};
/** 開いている間に読み直す間隔。AI が書いたものが、すぐに出るようにする */
const FOLLOW = 3000;

/** 読んで、見せている画面に知らせる */
function load(path: string): Promise<void> {
	const old = entries.get(path) ?? NONE;
	if (old.loading) return old.loading;
	const set = (next: Entry) => {
		entries.set(path, next);
		for (const notify of listeners) notify();
	};
	const loading = call("GET", path).then(
		(data) => {
			// 読み直しても変わっていなければ、画面を描き直さない
			if (!old.error && JSON.stringify(data) === JSON.stringify(old.data)) {
				entries.set(path, old);
			} else set({ data });
		},
		(error) => set({ data: old.data, error }),
	);
	entries.set(path, { ...old, loading });
	return loading;
}

/** 開きそうなものを、開く前に読んでおく。一度読んだものは、開いたときに読み直す */
export function preload(path: string): void {
	if (!entries.has(path)) load(path);
}

/** 書き込んだあとに読み直す。書く前に読み始めたものは、終わるのを待ってから読み直す */
export async function refresh(path: string): Promise<void> {
	await entries.get(path)?.loading;
	await load(path);
}

const subscribe = (notify: () => void) => {
	listeners.add(notify);
	return () => listeners.delete(notify);
};

/**
 * API から読んで見せる。見えている間は読み直し続けるので、AI が書いたものがそのまま出る。
 */
export function useResource<T>(path: string) {
	const entry = useSyncExternalStore(
		subscribe,
		() => entries.get(path) ?? NONE,
		() => NONE,
	);
	const reload = useCallback(() => refresh(path), [path]);
	useEffect(() => {
		load(path);
		const onFocus = () => {
			if (document.visibilityState === "visible") load(path);
		};
		document.addEventListener("visibilitychange", onFocus);
		window.addEventListener("focus", onFocus);
		const timer = setInterval(onFocus, FOLLOW);
		return () => {
			document.removeEventListener("visibilitychange", onFocus);
			window.removeEventListener("focus", onFocus);
			clearInterval(timer);
		};
	}, [path]);
	return { data: entry.data as T | undefined, error: entry.error, reload };
}
