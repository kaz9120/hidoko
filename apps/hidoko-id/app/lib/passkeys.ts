// パスキーの登録とサインイン。ブラウザの WebAuthn API と Worker の /api/passkeys をつなぐ。

import {
	type AuthenticationResponseJSON,
	browserSupportsWebAuthn,
	type PublicKeyCredentialCreationOptionsJSON,
	type PublicKeyCredentialRequestOptionsJSON,
	sendSignal,
	startAuthentication,
	startRegistration,
	WebAuthnError,
} from "@simplewebauthn/browser";
import {
	ApiError,
	errorMessage,
	postJson,
	type SigninResponse,
} from "./auth-api";
import { currentCopy } from "./locale";

// サーバー側の期限（10 分）より少し短くする。
const OPTIONS_MAX_AGE_MS = 9 * 60 * 1000;

export const supportsPasskeys = browserSupportsWebAuthn;

/** 操作の取り消しや、別の操作による中断。エラーとして騒がない。 */
export function isPasskeyCanceled(err: unknown): boolean {
	return (
		err instanceof Error &&
		(err.name === "NotAllowedError" || err.name === "AbortError")
	);
}

/** 画面に出す文。本人が取り消しただけなら null。 */
export function passkeyErrorMessage(err: unknown): string | null {
	if (isPasskeyCanceled(err)) return null;
	if (
		err instanceof WebAuthnError &&
		err.code === "ERROR_AUTHENTICATOR_PREVIOUSLY_REGISTERED"
	) {
		return currentCopy().errors.already_registered;
	}
	return errorMessage(err);
}

export async function registerPasskey(): Promise<void> {
	const { options } = await postJson<{
		options: PublicKeyCredentialCreationOptionsJSON;
	}>("/api/passkeys/register/options", {});
	const response = await startRegistration({ optionsJSON: options });
	await postJson("/api/passkeys/register/verify", { response });
}

type SigninOptions = PublicKeyCredentialRequestOptionsJSON;

/**
 * サインイン画面 1 つ分のやり取り。入力欄の候補とボタンで同じ問いかけを使う。別々に
 * 取ると、後から届いたほうの cookie がもう片方を無効にする。
 */
export class PasskeySignin {
	private cached: { at: number; options: Promise<SigninOptions> } | null = null;

	private options(): Promise<SigninOptions> {
		if (!this.cached || Date.now() - this.cached.at > OPTIONS_MAX_AGE_MS) {
			const options = postJson<{ options: SigninOptions }>(
				"/api/passkeys/signin/options",
				{},
			).then((res) => res.options);
			options.catch(() => {
				this.cached = null;
			});
			this.cached = { at: Date.now(), options };
		}
		return this.cached.options;
	}

	/** 端末でパスキーを選んでもらう。`autofill` ならメールの入力欄の候補に出して待つ。 */
	async choose(autofill: boolean): Promise<AuthenticationResponseJSON> {
		return startAuthentication({
			optionsJSON: await this.options(),
			useBrowserAutofill: autofill,
		});
	}

	async finish(
		response: AuthenticationResponseJSON,
		returnTo: string,
	): Promise<SigninResponse> {
		this.cached = null;
		try {
			return await postJson<SigninResponse>("/api/passkeys/signin/verify", {
				response,
				...(returnTo ? { returnTo } : {}),
			});
		} catch (err) {
			if (err instanceof ApiError && err.code === "unknown_passkey") {
				// 消したパスキーが端末の候補に残り続けないよう、対応するブラウザに伝える。
				sendSignal({
					signalName: "unknownCredential",
					rpID: window.location.hostname,
					credentialID: response.id,
				}).catch(() => {});
			}
			throw err;
		}
	}
}
