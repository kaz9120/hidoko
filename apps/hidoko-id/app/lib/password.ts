// サーバー側（workers/password.ts）と同じルール: 12〜200 文字、英字と数字を 1 つずつ。

export const PASSWORD_MIN = 12;
export const PASSWORD_MAX = 200;

export function isAcceptablePassword(password: string): boolean {
	return (
		password.length >= PASSWORD_MIN &&
		password.length <= PASSWORD_MAX &&
		/[A-Za-z]/.test(password) &&
		/\d/.test(password)
	);
}
