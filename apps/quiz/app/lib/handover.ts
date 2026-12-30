import { parseGoal, parseProgress } from "./changes";
import { SITE_URL } from "./site";
import { sessionStore } from "./store";
import { commit } from "./sync";

/**
 * 前の URL（shinra.y-kaz.com）から、成績を持って今の URL へ移る。
 *
 * localStorage はドメインごとに分かれるので、前の URL の側で読み、URL の # より後ろに載せて渡す。
 * # より後ろはサーバーに送られないので、アクセスの記録に成績が残らない。
 */
const OLD_HOST = "shinra.y-kaz.com";
const PARAM = "handover";
/** 取り込みは 1 回だけにする。成績を消したあとに前の URL を開いても、戻らないようにするため */
const DONE_KEY = "hidoko-shinra:handover:v1";

/** 描く前に動かす、head のスクリプト。前の URL では移動し、今の URL では受け取った値を URL から外す */
export const handoverScript = `(function(){var h=new URLSearchParams(location.hash.slice(1));if(location.hostname==="${OLD_HOST}"){document.documentElement.style.display="none";try{var d={};for(var i=0;i<localStorage.length;i++){var k=localStorage.key(i);if(k.indexOf("hidoko-shinra:")===0||k==="takibi-theme")d[k]=localStorage.getItem(k)}if(Object.keys(d).length)h.set("${PARAM}",JSON.stringify(d))}catch(e){}var s=h.toString();location.replace("${SITE_URL.replace(/\/$/, "")}"+location.pathname+location.search+(s?"#"+s:""));return}var v=h.get("${PARAM}");if(v===null)return;h.delete("${PARAM}");var r=h.toString();history.replaceState(null,"",location.pathname+location.search+(r?"#"+r:""));window.__handover=v;try{var t=JSON.parse(v)["takibi-theme"];if(t&&localStorage.getItem("takibi-theme")===null)localStorage.setItem("takibi-theme",t)}catch(e){}})()`;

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
		const read = (name: string) =>
			JSON.parse(data[`hidoko-shinra:${name}:v1`] ?? "null");
		const progress = read("progress");
		const goal = parseGoal(read("goal"));
		const session = read("session");
		if (progress || goal) {
			commit({ type: "import", progress: parseProgress(progress), goal });
		}
		if (Array.isArray(session?.items) && !sessionStore.get()) {
			sessionStore.set(session);
		}
		localStorage.setItem(DONE_KEY, String(Date.now()));
		return Boolean(progress || goal);
	} catch {
		// 壊れた値や、保存が禁止された環境では引き継がない
		return false;
	}
}
