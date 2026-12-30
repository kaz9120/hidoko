/**
 * dev でメールの代わりに画面へ出すリンクを検査する。URL のクエリで受け渡すので、
 * そのまま href に入れると任意の URL を画面に出せてしまう。同一オリジンの決まった
 * パスで、トークンの付いたものだけを通す。
 */
export function safeDevUrl(raw: string | null, path: string): string | null {
	if (!raw) return null;
	if (typeof window === "undefined") return null;
	try {
		const u = new URL(raw, window.location.origin);
		if (u.hostname !== "localhost") return null;
		if (u.pathname !== path) return null;
		if (!u.searchParams.get("token")) return null;
		return `${window.location.origin}${u.pathname}${u.search}`;
	} catch {
		return null;
	}
}
