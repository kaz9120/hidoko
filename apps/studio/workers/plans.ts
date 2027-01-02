// プランごとの上限。金額と並びは画面（app/routes/plan.tsx）が出す。

const MB = 1024 * 1024;

export interface Limits {
	/** 本人が置いた画像と動画の合計（バイト）。null は上限なし */
	storage: number | null;
	/**
	 * つないだ AI が、スライドを検査、撮影する回数。1 か月あたり。ブラウザを動かす費用がかかる。
	 * 100 回と 1,000 回は仮の値で、1 本作るのに使った回数を見て決め直す
	 */
	checks: number | null;
}

/** unlimited は作者のためのもので、画面の選択肢には出さない */
export const PLANS = {
	free: { storage: 500 * MB, checks: 100 },
	plus: { storage: 10 * 1024 * MB, checks: 1000 },
	unlimited: { storage: null, checks: null },
} satisfies Record<string, Limits>;

export type Plan = keyof typeof PLANS;
