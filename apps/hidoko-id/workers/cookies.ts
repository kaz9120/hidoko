// このサイトだけに届く cookie の読み書き。
//
// https では `__Host-` 接頭辞を付ける。ブラウザが Secure・Path=/・Domain なしを強制するので、
// y-kaz.com の他のサブドメインには送られず、そちらから上書きすることもできない。
// dev（http://localhost）では接頭辞が使えないので外す。

function isSecure(request: Request): boolean {
	return new URL(request.url).protocol === "https:";
}

function hostCookieName(request: Request, name: string): string {
	return isSecure(request) ? `__Host-${name}` : name;
}

/** `Set-Cookie` の値を作る。`maxAgeSec` が 0 なら cookie を消す。 */
export function serializeHostCookie(
	request: Request,
	name: string,
	value: string,
	maxAgeSec: number,
): string {
	const parts = [
		`${hostCookieName(request, name)}=${value}`,
		"Path=/",
		"HttpOnly",
		"SameSite=Lax",
		`Max-Age=${maxAgeSec}`,
	];
	if (isSecure(request)) parts.push("Secure");
	return parts.join("; ");
}

export function readHostCookie(request: Request, name: string): string | null {
	const target = hostCookieName(request, name);
	for (const part of (request.headers.get("cookie") ?? "").split(";")) {
		const eq = part.indexOf("=");
		if (eq < 0 || part.slice(0, eq).trim() !== target) continue;
		return part.slice(eq + 1).trim() || null;
	}
	return null;
}
