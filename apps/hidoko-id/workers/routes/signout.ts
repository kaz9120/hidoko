import { audit } from "../audit";
import {
	clearSessionCookie,
	destroySession,
	readSessionToken,
} from "../session";
import type { Env } from "../types";
import { jsonOk } from "./helpers";

export async function handleSignout(
	request: Request,
	env: Env,
): Promise<Response> {
	await destroySession(env, readSessionToken(request));
	audit("signout");
	return jsonOk({}, { headers: { "Set-Cookie": clearSessionCookie(request) } });
}
