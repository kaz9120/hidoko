/** HTML に埋めて渡す、開き方。スライドを配る Worker と、動かす部品の両方が読む */
export interface StageConfig {
	/**
	 * present は作る人の画面（発表者ビューとノートつき）、framed は共有したページの枠の中で、
	 * 操作の帯は枠の外（frame.ts）にある。public は slides.y-kaz.com
	 */
	view: "present" | "framed" | "public";
	/** ページごとの URL の根。`/<slug>/`。なければ位置は # に持つ */
	root?: string;
	/** 開いたときのページ。1 から数える */
	page?: number;
	/** 全文と PDF の URL。作り終えていなければ付けない */
	text?: string;
	pdf?: string;
}

export const CONFIG_ID = "stage-config";

/** 枠の外側のページに埋めて渡す設定。root はそのページの URL の根、src は枠の中で開く URL の根 */
export type FrameConfig =
	| {
			/** 共有したページ */
			view: "shared";
			src: string;
			root: string;
			/** 開いたときのページ。1 から数える */
			page: number;
			/** 動かないときに、前に動いた版へ切り替えられるか */
			fallback: boolean;
	  }
	/** 書きかけの再生と発表者ビュー */
	| { view: "play"; src: string; root: string };

export const FRAME_ID = "frame-config";
