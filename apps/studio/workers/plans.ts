// プランごとの上限。金額と並びは画面（app/routes/plan.tsx）が出す。

const MB = 1024 * 1024;

export interface Limits {
	/** 本人が置いたファイルの合計（バイト）。null は上限なし */
	storage: number | null;
	/** AI がスライドを検査、撮影する回数。1 か月あたり。ブラウザを動かす費用がかかる */
	checks: number | null;
}

/** unlimited は作者のためのもので、画面の選択肢には出さない */
export const PLANS = {
	free: { storage: 500 * MB, checks: 100 },
	plus: { storage: 10 * 1024 * MB, checks: 1000 },
	unlimited: { storage: null, checks: null },
} satisfies Record<string, Limits>;

export type Plan = keyof typeof PLANS;

/** 容量がいっぱいでも、文章を直せるようにする余裕 */
export const TEXT_SLACK = 10 * MB;
