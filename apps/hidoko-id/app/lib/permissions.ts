import { fill } from "app-kit/copy";
import type { Copy } from "~/copy";

/** アプリに許可する内容を、利用者に見せる言葉で並べる。 */
export function permissions(
	copy: Copy,
	grant: { app: string; scopes: string[] },
): string[] {
	const apps: Record<string, string> = copy.apps;
	const scopes: Record<string, string> = copy.scopes;
	return [
		fill(copy.authorize.useApp, { app: apps[grant.app] ?? grant.app }),
		...grant.scopes.map((scope) => scopes[scope] ?? scope),
	];
}
