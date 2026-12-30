const LABELS: Record<string, string> = {
	profile: "表示名とアバター画像を見る",
	email: "メールアドレスを見る",
};

/** 許可する範囲を、利用者に見せる言葉にする。 */
export function describeScope(scope: string): string {
	return LABELS[scope] ?? scope;
}
