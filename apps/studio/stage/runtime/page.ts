import type { TalkInfo } from "./app";

/** スライドを置いている画面（app/components/talk-preview.tsx、stage/frame.ts、stage/play.ts）に知らせること */
export type StageMessage =
	| { type: "stage:talk"; talk: TalkInfo }
	/** いま見せている状態。最初の 1 回は、描き終えた合図にもなる */
	| { type: "stage:at"; state: string }
	/** 何ページ目か。1 から数える */
	| { type: "stage:page"; done: number; total: number }
	| { type: "stage:overview"; open: boolean }
	/** 枠の中の人が頼むこと */
	| { type: "stage:fullscreen" }
	| { type: "stage:presenter" }
	| { type: "stage:error" };

/** スライドを置いている画面が、枠の中に頼むこと */
export type PageCommand =
	| { type: "page:next" | "page:previous" | "page:overview" | "page:close" }
	/** その状態（scene/step）へ移る */
	| { type: "page:at"; state: string };

export const embedded = window.parent !== window;

export function tellPage(message: StageMessage) {
	if (embedded) window.parent.postMessage(message, "*");
}

/** 枠の外から頼まれたことを受け取る */
export function onCommand(run: (command: PageCommand) => void) {
	const onMessage = (e: MessageEvent<PageCommand | undefined>) => {
		if (embedded && e.source === window.parent && e.data) run(e.data);
	};
	addEventListener("message", onMessage);
	return () => removeEventListener("message", onMessage);
}
