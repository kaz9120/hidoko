// URL と処理の対応。

import {
	AVATAR_PATH,
	handleDeleteAvatar,
	handleGetAvatar,
	handlePutAvatar,
} from "../avatar";
import { handleGoogleCallback, handleGoogleStart } from "../oidc/google";
import { turnstileSiteKey } from "../turnstile";
import type { Env } from "../types";
import {
	handleChangePassword,
	handleDeleteAccount,
	handleListSessions,
	handleMe,
	handleRequestEmailChange,
	handleRevokeOtherSessions,
	handleRevokeSession,
	handleUpdateProfile,
} from "./account";
import { jsonOk } from "./helpers";
import {
	handleBeginConsent,
	handleDecideConsent,
	handleListConnections,
	handleRevokeConnection,
} from "./oauth";
import {
	handleDeletePasskey,
	handleListPasskeys,
	handlePasskeyRegisterOptions,
	handlePasskeyRegisterVerify,
	handlePasskeySigninOptions,
	handlePasskeySigninVerify,
} from "./passkeys";
import { handleResetConfirm, handleResetRequest } from "./reset";
import { handleSignin } from "./signin";
import { handleSignout } from "./signout";
import { handleSignup } from "./signup";
import {
	handleVerify,
	handleVerifyConfirm,
	handleVerifyResend,
} from "./verify";
import { handleVerifyEmailChange } from "./verify-email-change";

type Handler = (
	request: Request,
	env: Env,
	ctx: ExecutionContext,
) => Promise<Response>;

/** 決まった URL の経路。ログインが要らない経路は、test/guards.test.ts の一覧にも足す */
export const ROUTES: Record<string, Record<string, Handler>> = {
	"/api/signup": { POST: handleSignup },
	"/api/signin": { POST: handleSignin },
	"/api/signout": { POST: handleSignout },
	"/api/reset/request": { POST: handleResetRequest },
	"/api/reset/confirm": { POST: handleResetConfirm },
	"/api/verify/confirm": { POST: handleVerifyConfirm },
	"/api/verify/resend": { POST: handleVerifyResend },
	"/api/config": {
		GET: async (_request, env) =>
			jsonOk({ turnstileSiteKey: turnstileSiteKey(env) }),
	},
	"/api/me": { GET: handleMe },
	"/api/sessions": { GET: handleListSessions },
	"/api/sessions/revoke-others": { POST: handleRevokeOtherSessions },
	"/api/account": { PATCH: handleUpdateProfile, DELETE: handleDeleteAccount },
	"/api/account/avatar": { PUT: handlePutAvatar, DELETE: handleDeleteAvatar },
	"/api/account/password": { POST: handleChangePassword },
	"/api/account/email": { POST: handleRequestEmailChange },
	"/api/passkeys": { GET: handleListPasskeys },
	"/api/passkeys/register/options": { POST: handlePasskeyRegisterOptions },
	"/api/passkeys/register/verify": { POST: handlePasskeyRegisterVerify },
	"/api/passkeys/signin/options": { POST: handlePasskeySigninOptions },
	"/api/passkeys/signin/verify": { POST: handlePasskeySigninVerify },
	"/api/connections": { GET: handleListConnections },
	"/api/oauth/consent": { POST: handleBeginConsent },
	"/api/oauth/consent/decide": { POST: handleDecideConsent },
	"/verify": { GET: handleVerify },
	"/verify-email-change": { GET: handleVerifyEmailChange },
	"/oauth/start/google": { GET: handleGoogleStart },
	"/oauth/callback/google": { GET: handleGoogleCallback },
};

export function methodsFor(path: string): Record<string, Handler> | undefined {
	if (Object.hasOwn(ROUTES, path)) return ROUTES[path];
	const sessionId = path.match(/^\/api\/sessions\/([^/]+)\/revoke$/)?.[1];
	if (sessionId) {
		return { POST: (req, env) => handleRevokeSession(req, env, sessionId) };
	}
	const grantId = path.match(/^\/api\/connections\/([^/]+)\/revoke$/)?.[1];
	if (grantId) {
		return { POST: (req, env) => handleRevokeConnection(req, env, grantId) };
	}
	if (path.startsWith(AVATAR_PATH)) {
		const id = path.slice(AVATAR_PATH.length);
		return { GET: (_req, env) => handleGetAvatar(env, id) };
	}
	const passkeyId = path.match(/^\/api\/passkeys\/([\w-]+)$/)?.[1];
	if (passkeyId) {
		return {
			DELETE: (req, env, ctx) => handleDeletePasskey(req, env, ctx, passkeyId),
		};
	}
	return undefined;
}
