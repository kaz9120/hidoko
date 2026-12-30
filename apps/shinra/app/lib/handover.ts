import { DEFAULT_GOAL } from "./coach";
import type { Progress } from "./progress";
import { SITE_URL } from "./site";
import { goalStore, progressStore, sessionStore } from "./store";

/**
 * 前の URL（shinra.y-kaz.com）から、成績を持って今の URL へ移る。
 *
 * localStorage はドメインごとに分かれるので、前の URL の側で読み、URL の # より後ろに載せて渡す。
 * # より後ろはサーバーに送られないので、成績が端末の外に出ない。
 */
const OLD_HOST = "shinra.y-kaz.com";
const PARAM = "handover";
/** 取り込みは 1 回だけにする。成績を消したあとに前の URL を開いても、戻らないようにするため */
const DONE_KEY = "hidoko-shinra:handover:v1";

/** 描く前に動かす、head のスクリプト。前の URL では移動し、今の URL では受け取った値を URL から外す */
export const handoverScript = `(function(){var h=new URLSearchParams(location.hash.slice(1));if(location.hostname==="${OLD_HOST}"){document.documentElement.style.display="none";try{var d={};for(var i=0;i<localStorage.length;i++){var k=localStorage.key(i);if(k.indexOf("hidoko-shinra:")===0||k==="takibi-theme")d[k]=localStorage.getItem(k)}if(Object.keys(d).length)h.set("${PARAM}",JSON.stringify(d))}catch(e){}var s=h.toString();location.replace("${SITE_URL.replace(/\/$/, "")}"+location.pathname+location.search+(s?"#"+s:""));return}var v=h.get("${PARAM}");if(v===null)return;h.delete("${PARAM}");var r=h.toString();history.replaceState(null,"",location.pathname+location.search+(r?"#"+r:""));window.__handover=v;try{var t=JSON.parse(v)["takibi-theme"];if(t&&localStorage.getItem("takibi-theme")===null)localStorage.setItem("takibi-theme",t)}catch(e){}})()`;

const isObject = (v: unknown): v is Record<string, unknown> =>
	typeof v === "object" && v !== null && !Array.isArray(v);

const hasNumbers = (v: unknown, keys: string[]) =>
	isObject(v) && keys.every((k) => Number.isFinite(v[k]));

const pick = <T>(v: unknown, keys: string[]): Record<string, T> =>
	isObject(v)
		? (Object.fromEntries(
				Object.entries(v).filter(([, x]) => hasNumbers(x, keys)),
			) as Record<string, T>)
		: {};

/** 前の URL の成績を足す。同じ問題の成績は、移った先で解いたものを残す */
export function mergeProgress(current: Progress, old: unknown): Progress {
	if (!isObject(old)) return current;
	const days = pick<{ seen: number; correct: number }>(old.days, [
		"seen",
		"correct",
	]);
	for (const [key, day] of Object.entries(current.days ?? {})) {
		days[key] = {
			seen: (days[key]?.seen ?? 0) + day.seen,
			correct: (days[key]?.correct ?? 0) + day.correct,
		};
	}
	const sessions = (Array.isArray(old.sessions) ? old.sessions : []).filter(
		(s) => hasNumbers(s, ["at", "total", "correct"]),
	) as Progress["sessions"];
	const bookmarks = (Array.isArray(old.bookmarks) ? old.bookmarks : []).filter(
		(b): b is string => typeof b === "string",
	);
	return {
		records: {
			...pick(old.records, ["seen", "correct", "streak", "lastAt"]),
			...current.records,
		},
		// 移った先の履歴のほうが新しいので、先に並べる
		sessions: [...current.sessions, ...sessions].slice(0, 50),
		bookmarks: [...new Set([...current.bookmarks, ...bookmarks])],
		days,
	};
}

/** 受け取った値を保存する。成績を取り込んだら true を返す */
export function receiveHandover(): boolean {
	if (typeof window === "undefined") return false;
	const holder = window as { __handover?: string };
	const text = holder.__handover;
	delete holder.__handover;
	if (text === undefined) return false;
	try {
		if (localStorage.getItem(DONE_KEY) !== null) return false;
		const data = JSON.parse(text);
		const read = (name: string): unknown =>
			JSON.parse(data[`hidoko-shinra:${name}:v1`] ?? "null");
		const progress = read("progress");
		const goal = read("goal");
		const session = read("session");
		if (isObject(progress)) {
			progressStore.update((p) => mergeProgress(p, progress));
		}
		if (isObject(goal) && goalStore.get() === DEFAULT_GOAL) {
			goalStore.set({ ...DEFAULT_GOAL, ...goal });
		}
		if (
			isObject(session) &&
			Array.isArray(session.items) &&
			!sessionStore.get()
		) {
			sessionStore.set(
				session as unknown as Parameters<typeof sessionStore.set>[0],
			);
		}
		localStorage.setItem(DONE_KEY, String(Date.now()));
		return isObject(progress) || isObject(goal);
	} catch {
		// 壊れた値や、保存が禁止された環境では引き継がない
		return false;
	}
}
