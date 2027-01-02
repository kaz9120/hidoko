import type { TalkInfo } from "./app";

/** スライドを置いている画面（app/components/talk-preview.tsx と stage/frame.ts）に知らせること */
export type StageMessage =
	| { type: "stage:talk"; talk: TalkInfo }
	/** いま見せている状態。最初の 1 回は、描き終えた合図にもなる */
	| { type: "stage:at"; state: string }
	/** 何ページ目か。1 から数える */
	| { type: "stage:page"; done: number; total: number }
	| { type: "stage:overview"; open: boolean }
	/** 枠の中からは、全画面にできない */
	| { type: "stage:fullscreen" }
	| { type: "stage:error" };

/** 共有したページが、枠の中のスライドに頼むこと */
export interface PageCommand {
	type: "page:next" | "page:previous" | "page:overview" | "page:close";
}

export function tellPage(message: StageMessage) {
	if (window.parent !== window) window.parent.postMessage(message, "*");
}
