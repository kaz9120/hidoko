import { fill } from "app-kit/copy";
import { copy } from "~/copy";

/** アプリに許可する内容を、利用者に見せる言葉で並べる。 */
export function permissions(grant: {
	appName: string;
	scopes: string[];
}): string[] {
	const names: Record<string, string> = copy.scopes;
	return [
		fill(copy.authorize.useApp, { app: grant.appName }),
		...grant.scopes.map((scope) => names[scope] ?? scope),
	];
}
