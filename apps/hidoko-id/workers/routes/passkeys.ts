// パスキー（WebAuthn）の登録、一覧、削除と、パスキーでのサインイン。
// 署名の検証は @simplewebauthn/server に任せる。

import {
	type AuthenticationResponseJSON,
	generateAuthenticationOptions,
	generateRegistrationOptions,
	type RegistrationResponseJSON,
	verifyAuthenticationResponse,
	verifyRegistrationResponse,
} from "@simplewebauthn/server";
import { isoBase64URL, isoUint8Array } from "@simplewebauthn/server/helpers";
import { audit } from "../audit";
import { readHostCookie, serializeHostCookie } from "../cookies";
import { sendPasskeyNotice } from "../email";
import { allowAccount, allowClient, tooManyRequests } from "../rate-limit";
import { resolveRedirect } from "../return-to";
import { createSession } from "../session";
import { now, randomToken, sha256Hex } from "../tokens";
import type { Env } from "../types";
import { requireRecentAuth, requireUser } from "./account";
import { inBackground, jsonError, jsonOk, readJson } from "./helpers";

const RP_NAME = "共通アカウント";
const MAX_PASSKEYS = 10;
const CHALLENGE_TTL_MS = 10 * 60 * 1000;
// EdDSA、ES256、RS256
const ALGORITHMS = [-8, -7, -257];

// 問いかけを受け取ったブラウザに持たせる cookie。他人が進めた手続きの続きを、別の
// ブラウザで終えられないようにする。
const CHALLENGE_COOKIE = "hidoko_webauthn";

// 登録したパスキーの保管先の名前。一覧で見分けるためだけに使う。
const PROVIDERS: Record<string, string> = {
	"fbfc3007-154e-4ecc-8c0b-6e020557d7bd": "Apple パスワード",
	"dd4ec289-e01d-41c9-bb89-70fa845d4bf2": "Apple パスワード",
	"ea9b8d66-4d01-1d21-3ce4-b6b48cb575d4": "Google パスワードマネージャー",
	"adce0002-35bc-c60a-648b-0b25f1f05503": "Mac の Chrome",
	"08987058-cadc-4b81-b6e1-30de50dcbe96": "Windows Hello",
	"9ddd1817-af5a-4672-a2b5-3e3dd95000a9": "Windows Hello",
	"6028b017-b1d4-4c02-b4b3-afcdafc96bb2": "Windows Hello",
	"bada5566-a7aa-401f-bd96-45619a55120d": "1Password",
	"d548826e-79b4-db40-a3d8-11116f7e8349": "Bitwarden",
};

interface PasskeyRow {
	id: string;
	user_id: string;
	public_key: string;
	counter: number;
	transports: string;
	name: string;
	created_at: number;
	last_used_at: number | null;
}

/** パスキーが有効なサイト。鍵はこのドメインに結び付き、偽のサイトでは使えない。 */
function relyingParty(
	env: Env,
	request: Request,
): { id: string; origin: string } {
	// dev では Vite 経由だと Worker から見た URL が画面と食い違うので、Origin を使う。
	const { origin, hostname } = new URL(
		env.PUBLIC_BASE_URL || request.headers.get("origin") || request.url,
	);
	return { id: hostname, origin };
}

async function issueChallenge(
	env: Env,
	request: Request,
	userId: string | null,
): Promise<{ challenge: Uint8Array<ArrayBuffer>; cookie: string }> {
	const challenge = randomToken();
	await env.DB.prepare(
		"INSERT INTO webauthn_challenges (challenge_hash, user_id, expires_at) VALUES (?, ?, ?)",
	)
		.bind(await sha256Hex(challenge), userId, now() + CHALLENGE_TTL_MS)
		.run();
	return {
		challenge: isoBase64URL.toBuffer(challenge),
		cookie: serializeHostCookie(
			request,
			CHALLENGE_COOKIE,
			challenge,
			CHALLENGE_TTL_MS / 1000,
		),
	};
}

/** 出してあった問いかけを使い切って返す。検証の成否に関わらず 2 度は使えない。 */
async function takeChallenge(
	env: Env,
	request: Request,
	userId: string | null,
): Promise<string | null> {
	const challenge = readHostCookie(request, CHALLENGE_COOKIE);
	if (!challenge) return null;
	const row = await env.DB.prepare(
		"DELETE FROM webauthn_challenges WHERE challenge_hash = ? AND user_id IS ? AND expires_at >= ? RETURNING challenge_hash",
	)
		.bind(await sha256Hex(challenge), userId, now())
		.first();
	return row ? challenge : null;
}

function challengeExpired(): Response {
	return jsonError(
		400,
		"時間が経ちすぎた。もう一度やり直す",
		"challenge_expired",
	);
}

/** GET /api/passkeys */
export async function handleListPasskeys(
	request: Request,
	env: Env,
): Promise<Response> {
	const guard = await requireUser(request, env);
	if (guard instanceof Response) return guard;
	const { results } = await env.DB.prepare(
		"SELECT id, name, created_at, last_used_at FROM passkeys WHERE user_id = ? ORDER BY created_at DESC",
	)
		.bind(guard.user.id)
		.all<PasskeyRow>();
	return jsonOk({
		passkeys: results.map((r) => ({
			id: r.id,
			name: r.name,
			createdAt: r.created_at,
			lastUsedAt: r.last_used_at,
		})),
	});
}

/** POST /api/passkeys/register/options */
export async function handlePasskeyRegisterOptions(
	request: Request,
	env: Env,
): Promise<Response> {
	const guard = await requireUser(request, env);
	if (guard instanceof Response) return guard;
	const { user } = guard;
	const stale = requireRecentAuth(user);
	if (stale) return stale;
	if (!(await allowAccount(env, user.email))) return tooManyRequests();

	const { results } = await env.DB.prepare(
		"SELECT id, transports FROM passkeys WHERE user_id = ?",
	)
		.bind(user.id)
		.all<Pick<PasskeyRow, "id" | "transports">>();
	if (results.length >= MAX_PASSKEYS) {
		return jsonError(
			409,
			`パスキーは ${MAX_PASSKEYS} 個まで。使っていないものを消してから登録する`,
			"too_many_passkeys",
		);
	}

	const { challenge, cookie } = await issueChallenge(env, request, user.id);
	const options = await generateRegistrationOptions({
		rpName: RP_NAME,
		rpID: relyingParty(env, request).id,
		userID: isoUint8Array.fromUTF8String(user.id),
		userName: user.email,
		userDisplayName: user.displayName ?? user.email,
		challenge,
		timeout: CHALLENGE_TTL_MS,
		attestationType: "none",
		excludeCredentials: results.map((r) => ({
			id: r.id,
			transports: JSON.parse(r.transports),
		})),
		// メールの入力なしで選べるよう端末に残し、使うたびに生体認証か PIN を求める。
		authenticatorSelection: {
			residentKey: "required",
			userVerification: "required",
		},
		supportedAlgorithmIDs: ALGORITHMS,
	});
	return jsonOk({ options }, { headers: { "Set-Cookie": cookie } });
}

/** POST /api/passkeys/register/verify */
export async function handlePasskeyRegisterVerify(
	request: Request,
	env: Env,
	ctx: ExecutionContext,
): Promise<Response> {
	const guard = await requireUser(request, env);
	if (guard instanceof Response) return guard;
	const { user } = guard;
	const stale = requireRecentAuth(user);
	if (stale) return stale;

	const body = await readJson<{ response: RegistrationResponseJSON }>(request);
	if (!body) return jsonError(400, "リクエストボディが不正", "bad_json");
	const expectedChallenge = await takeChallenge(env, request, user.id);
	if (!expectedChallenge) return challengeExpired();

	const rp = relyingParty(env, request);
	const info = await verifyRegistrationResponse({
		response: body.response as RegistrationResponseJSON,
		expectedChallenge,
		expectedOrigin: rp.origin,
		expectedRPID: rp.id,
		requireUserVerification: true,
		supportedAlgorithmIDs: ALGORITHMS,
	}).then(
		(result) => result.registrationInfo,
		() => undefined,
	);
	if (!info) {
		return jsonError(400, "パスキーを確認できなかった", "invalid_passkey");
	}

	const { credential } = info;
	const name = PROVIDERS[info.aaguid] ?? "パスキー";
	const inserted = await env.DB.prepare(
		`INSERT INTO passkeys (id, user_id, public_key, counter, transports, name, created_at)
		 VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT (id) DO NOTHING RETURNING id`,
	)
		.bind(
			credential.id,
			user.id,
			isoBase64URL.fromBuffer(credential.publicKey),
			credential.counter,
			JSON.stringify(credential.transports ?? []),
			name,
			now(),
		)
		.first();
	if (!inserted) {
		return jsonError(409, "このパスキーは登録済み", "already_registered");
	}
	audit("passkey_added", { userId: user.id });
	await inBackground(env, ctx, "passkey notice", () =>
		sendPasskeyNotice(env, { to: user.email, name, change: "added" }),
	);
	return jsonOk({});
}

/** DELETE /api/passkeys/:id */
export async function handleDeletePasskey(
	request: Request,
	env: Env,
	ctx: ExecutionContext,
	passkeyId: string,
): Promise<Response> {
	const guard = await requireUser(request, env);
	if (guard instanceof Response) return guard;
	const { user } = guard;
	const stale = requireRecentAuth(user);
	if (stale) return stale;

	const deleted = await env.DB.prepare(
		"DELETE FROM passkeys WHERE id = ? AND user_id = ? RETURNING name",
	)
		.bind(passkeyId, user.id)
		.first<{ name: string }>();
	if (!deleted) {
		return jsonError(404, "対象のパスキーが見つからない", "not_found");
	}
	audit("passkey_removed", { userId: user.id });
	await inBackground(env, ctx, "passkey notice", () =>
		sendPasskeyNotice(env, {
			to: user.email,
			name: deleted.name,
			change: "removed",
		}),
	);
	return jsonOk({});
}

/** POST /api/passkeys/signin/options */
export async function handlePasskeySigninOptions(
	request: Request,
	env: Env,
): Promise<Response> {
	if (!(await allowClient(env, request))) return tooManyRequests();
	const { challenge, cookie } = await issueChallenge(env, request, null);
	// どの鍵を使うかは端末の側で選ぶ。登録の有無をここから推測させない。
	const options = await generateAuthenticationOptions({
		rpID: relyingParty(env, request).id,
		challenge,
		timeout: CHALLENGE_TTL_MS,
		userVerification: "required",
	});
	return jsonOk({ options }, { headers: { "Set-Cookie": cookie } });
}

/** POST /api/passkeys/signin/verify */
export async function handlePasskeySigninVerify(
	request: Request,
	env: Env,
): Promise<Response> {
	const body = await readJson<{
		response: AuthenticationResponseJSON;
		returnTo: string;
	}>(request);
	const response = body?.response as AuthenticationResponseJSON | undefined;
	if (!body || typeof response?.id !== "string") {
		return jsonError(400, "リクエストボディが不正", "bad_json");
	}
	if (!(await allowClient(env, request))) return tooManyRequests();
	const expectedChallenge = await takeChallenge(env, request, null);
	if (!expectedChallenge) return challengeExpired();

	const passkey = await env.DB.prepare(
		`SELECT p.* FROM passkeys p JOIN users u ON u.id = p.user_id
		 WHERE p.id = ? AND u.email_verified = 1`,
	)
		.bind(response.id)
		.first<PasskeyRow>();
	if (!passkey) {
		audit("signin_failed", { reason: "unknown_passkey" });
		return jsonError(
			401,
			"このパスキーは登録されていない。別の方法でサインインする",
			"unknown_passkey",
		);
	}

	const rp = relyingParty(env, request);
	const handle = isoBase64URL.fromUTF8String(passkey.user_id);
	const result =
		response.response?.userHandle === handle
			? await verifyAuthenticationResponse({
					response,
					expectedChallenge,
					expectedOrigin: rp.origin,
					expectedRPID: rp.id,
					requireUserVerification: true,
					credential: {
						id: passkey.id,
						publicKey: isoBase64URL.toBuffer(passkey.public_key),
						counter: passkey.counter,
					},
				}).catch(() => null)
			: null;
	if (!result?.verified) {
		audit("signin_failed", {
			reason: "invalid_passkey",
			userId: passkey.user_id,
		});
		return jsonError(401, "パスキーを確認できなかった", "invalid_passkey");
	}

	await env.DB.prepare(
		"UPDATE passkeys SET counter = ?, last_used_at = ? WHERE id = ?",
	)
		.bind(result.authenticationInfo.newCounter, now(), passkey.id)
		.run();
	const { cookie } = await createSession(env, passkey.user_id, request);
	audit("signin_succeeded", { userId: passkey.user_id, method: "passkey" });
	return jsonOk(
		{ redirectTo: resolveRedirect(env, body.returnTo) },
		{ headers: { "Set-Cookie": cookie } },
	);
}
