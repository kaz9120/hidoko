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

/** 共有したページに埋めて渡す、枠の外の設定 */
export interface FrameConfig {
	/** 枠の中で開く URL の根 */
	src: string;
	/** このページの URL の根 */
	root: string;
	/** 開いたときのページ。1 から数える */
	page: number;
	/** 動かないときに、前に動いた版へ切り替えられるか */
	fallback: boolean;
}

export const FRAME_ID = "frame-config";
