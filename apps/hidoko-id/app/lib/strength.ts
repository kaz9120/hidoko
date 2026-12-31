// パスワード強度スコア（0〜3 の 4 段階）。
// zxcvbn は SPA バンドルに重いので軽量ヒューリスティクスで代替する。
// サーバー側ルール（12 文字以上、英字・数字を含む）の baseline を満たしていない
// 間は 0 を返す。baseline を満たしたあとは、長さと文字種の多様性で +1 ずつ加算する。

import { isAcceptablePassword } from "./password";

export type StrengthScore = 0 | 1 | 2 | 3;

export function scorePassword(password: string): StrengthScore {
	if (!isAcceptablePassword(password)) return 0;

	let bonus = 0;
	const hasUpper = /[A-Z]/.test(password);
	const hasLower = /[a-z]/.test(password);
	const hasSymbol = /[^A-Za-z0-9]/.test(password);

	if ((hasUpper && hasLower) || hasSymbol) bonus++;
	if (password.length >= 16) bonus++;

	return (1 + bonus) as 1 | 2 | 3;
}
