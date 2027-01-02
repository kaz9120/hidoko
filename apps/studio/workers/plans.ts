const MB = 1024 * 1024;

/**
 * プランごとの、本人が置いた画像と動画の合計の上限（バイト）。null は上限なし。
 * unlimited は作者のためのもので、画面の選択肢には出さない。金額は画面の文言が持つ
 */
export const PLANS = {
	free: 500 * MB,
	plus: 10 * 1024 * MB,
	unlimited: null,
} satisfies Record<string, number | null>;

export type Plan = keyof typeof PLANS;

/**
 * 1 人が 1 か月にスライドを検査、撮影できる回数。プランとは関係なく、つないだ AI が
 * 止まらなくなったときに、ブラウザを動かす費用を抑えるためのもの
 */
export const MAX_CHECKS = 2000;
