/** HTML に埋めて渡す、開き方。スライドを配る Worker と、動かす部品の両方が読む */
export interface StageConfig {
	/** present は作る人の画面（発表者ビューとノートつき）、public は公開した画面 */
	view: "present" | "public";
	/** ページごとの URL の根。`/<slug>/`。なければ位置は # に持つ */
	root?: string;
	/** 開いたときのページ。1 から数える */
	page?: number;
	/** 全文と PDF の URL。作り終えていなければ付けない */
	text?: string;
	pdf?: string;
}

export const CONFIG_ID = "stage-config";
