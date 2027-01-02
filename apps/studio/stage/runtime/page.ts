import type { Shortcut } from "../shortcuts";
import type { TalkInfo } from "./app";

/** スライドを置いている画面（app/lib/deck.ts、stage/frame.ts、stage/play.ts）に知らせること */
export type StageMessage =
	| { type: "stage:talk"; talk: TalkInfo }
	/** いま見せている状態。最初の 1 回は、描き終えた合図にもなる */
	| {
			type: "stage:at";
			state: string;
			/** 枠の外に頼まれて移ったので、ほかの窓へは伝えなくてよい */
			led?: boolean;
	  }
	/** 何ページ目か。1 から数える */
	| { type: "stage:page"; done: number; total: number }
	| { type: "stage:overview"; open: boolean }
	/** 枠の中の人が頼むこと */
	| { type: "stage:fullscreen" }
	/** 再生を終える。画面いっぱいの間の Esc は、ブラウザが受け取る */
	| { type: "stage:close" }
	| { type: "stage:presenter" }
	| { type: "stage:error" }
	/** 作品の画面の枠の中で押されたキー。どこへ移るかは、枠の外が決める */
	| { type: "stage:press"; shortcut: Shortcut }
	/** 縮小版の並びで選んだのが何枚目か。0 から数える */
	| { type: "stage:pick"; page: number }
	/** 縮小版の並びを、どこまで送ったか */
	| { type: "stage:scroll"; top: number };

/** スライドを置いている画面が、枠の中に頼むこと */
export type PageCommand =
	| { type: "page:next" | "page:previous" | "page:overview" | "page:close" }
	/** その状態（scene/step）へ移る。cut なら、動きを見せずに終わりの姿を出す */
	| { type: "page:at"; state: string; cut?: boolean };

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
