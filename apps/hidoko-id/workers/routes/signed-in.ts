import {
	forgetReturnTo,
	rememberedReturnTo,
	resolveRedirect,
} from "../return-to";
import { createSession } from "../session";
import type { Env } from "../types";
import { loadMeOf } from "./account";
import { jsonOk } from "./helpers";

/**
 * 本人だと確かめ終えたあとの応答。セッションを発行し、行き先を返す。このサイトの画面へ
 * 進むときは、そこで使う /api/me の中身も添えて、もう一度聞きに来させない。
 */
export async function signedIn(
	request: Request,
	env: Env,
	userId: string,
	returnTo: unknown,
): Promise<Response> {
	const redirectTo = resolveRedirect(
		env,
		returnTo || rememberedReturnTo(request),
	);
	const showsAccount = redirectTo === "/" || redirectTo.startsWith("/account");
	const [{ cookie }, me] = await Promise.all([
		createSession(env, userId, request),
		showsAccount ? loadMeOf(env, userId).catch(() => null) : null,
	]);
	return jsonOk(
		{ redirectTo, ...(me ? { me } : {}) },
		{
			headers: [
				["Set-Cookie", cookie],
				["Set-Cookie", forgetReturnTo(request)],
			],
		},
	);
}
