import type { TalkInfo } from "./app";

/** 書きかけを置いている作品の画面（app/components/talk-preview.tsx）に知らせること */
export type StageMessage =
	| { type: "stage:talk"; talk: TalkInfo }
	/** いま見せている状態。最初の 1 回は、描き終えた合図にもなる */
	| { type: "stage:at"; state: string }
	| { type: "stage:error" };

export function tellPage(message: StageMessage) {
	if (window.parent !== window) window.parent.postMessage(message, "*");
}
