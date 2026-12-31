// アカウントの画面で使うデータ。一度読んだものをメモリに持ち、次に開くときはすぐに出して、
// 裏で読み直す。ブラウザには保存しない。

import { useEffect, useState, useSyncExternalStore } from "react";
import {
	fetchConnections,
	fetchMe,
	fetchPasskeys,
	fetchSessions,
} from "./account-api";
import { ApiError, type Me } from "./auth-api";

function listOf<T>(fetcher: () => Promise<T[]>) {
	const listeners = new Set<() => void>();
	let value: T[] | null = null;
	let loading: Promise<void> | null = null;
	// 読み込み中に書き換わったら、あとから届いた古い答えを捨てるための番号。
	let version = 0;

	function set(next: T[] | null): void {
		value = next;
		version++;
		loading = null;
		for (const notify of listeners) notify();
	}

	return {
		get: () => value,
		set,
		/** 消し終えたものを、読み直さずに一覧から外す。 */
		remove(gone: (item: T) => boolean): void {
			set(value?.filter((item) => !gone(item)) ?? null);
		},
		subscribe(notify: () => void) {
			listeners.add(notify);
			return () => {
				listeners.delete(notify);
			};
		},
		/** 読み直す。読んでいる途中なら、それを待つ。`changed` なら、その答えは古いので捨てる。 */
		refresh(changed = false): Promise<void> {
			if (loading && !changed) return loading;
			version++;
			const asked = version;
			const run = fetcher()
				.then((next) => {
					if (version === asked) set(next);
				})
				.finally(() => {
					if (loading === run) loading = null;
				});
			loading = run;
			return run;
		},
	};
}

type AccountList<T> = ReturnType<typeof listOf<T>>;

export const sessionList = listOf(fetchSessions);
export const connectionList = listOf(fetchConnections);
export const passkeyList = listOf(fetchPasskeys);

const LISTS = [sessionList, connectionList, passkeyList];

/** タブを押す前に読んでおく。失敗したら、開いたときに読み直してエラーを出す。 */
export function preloadAccount(): void {
	for (const list of LISTS) list.refresh().catch(() => {});
}

/** 一覧を読む。前に読んだものがあれば、それを出しながら読み直す。 */
export function useAccountList<T>(
	list: AccountList<T>,
	onError: (err: unknown) => void,
): T[] | null {
	const value = useSyncExternalStore(list.subscribe, list.get, list.get);
	const [report] = useState(() => onError);
	useEffect(() => {
		list.refresh().catch(report);
	}, [list, report]);
	return value;
}

/** サインインの応答に付いてきた、次の画面で使う分。 */
let handedMe: Me | null = null;

/** ログインしている人が替わるときに、前の人の分を捨てる。 */
export function resetAccount(me: Me | null = null): void {
	handedMe = me;
	for (const list of LISTS) list.set(null);
}

/** /api/me の答え。サインインの応答か HTML に付いてきていれば、聞きに行かない。 */
export async function loadMe(): Promise<Me> {
	const handed = handedMe ?? (await meFromHtml());
	handedMe = null;
	return handed ?? fetchMe();
}

/** Worker が HTML の最後に入れたもの（workers/pages.ts）。使うのは 1 回だけ。 */
async function meFromHtml(): Promise<Me | null> {
	if (document.readyState === "loading") {
		await new Promise((resolve) =>
			document.addEventListener("DOMContentLoaded", resolve, { once: true }),
		);
	}
	const script = document.getElementById("initial-me");
	if (!script) return null;
	script.remove();
	const body = JSON.parse(script.textContent ?? "") as { ok: boolean } & Me;
	if (!body.ok) throw new ApiError(401);
	return body;
}
