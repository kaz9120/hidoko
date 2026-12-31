// SPA から Worker の /api/* を呼ぶラッパ。サーバー側のレスポンス型をここに集約する。

import { errorText } from "~/copy";
import { currentCopy, getLocale } from "./locale";

/** ログイン中の人。/api/me が返す。 */
export interface Me {
	user: {
		id: string;
		email: string;
		emailVerified: boolean;
		displayName: string | null;
		avatarUrl: string | null;
	};
	login: {
		hasPassword: boolean;
		/** Google と連携していなければ null。email は、次に Google でログインするまで不明なことがある。 */
		google: { email: string | null } | null;
	};
}

export interface SignupRequest {
	email: string;
	password: string;
	termsAccepted: boolean;
	turnstileToken?: string;
}

export interface SignupResponse {
	ok: true;
	email: string;
	// dev で sender 未設定のとき、トークンを返してメール表示の代わりに使えるようにする。
	devVerifyUrl?: string;
}

export interface SigninRequest {
	email: string;
	password: string;
	returnTo?: string;
	turnstileToken?: string;
}

export interface SigninResponse {
	ok: true;
	// signin 完了後の遷移先。
	redirectTo: string;
	/** このサイトのアカウントの画面へ進むときに付く、/api/me の中身。 */
	me?: Me;
}

export class ApiError extends Error {
	code: string | undefined;
	status: number;
	constructor(status: number, code?: string) {
		super(`HTTP ${status} ${code ?? ""}`);
		this.code = code;
		this.status = status;
	}
}

/** エラーを画面に出す文にする。 */
export function errorMessage(err: unknown, fallback?: string): string {
	return errorText(
		currentCopy(),
		err instanceof ApiError ? err.code : undefined,
		fallback,
	);
}

/** Worker の JSON を読む。失敗の応答なら ApiError を投げる。 */
export async function readJsonOk<T>(res: Response): Promise<T> {
	const body = (await res.json().catch(() => null)) as {
		ok?: boolean;
		code?: string;
	} | null;
	if (!res.ok || body?.ok !== true) throw new ApiError(res.status, body?.code);
	return body as T;
}

export async function postJson<T>(path: string, body: unknown): Promise<T> {
	const res = await fetch(path, {
		method: "POST",
		headers: {
			"Content-Type": "application/json",
			// メールを、画面と同じ言語で送ってもらう。
			"Accept-Language": getLocale(),
		},
		body: JSON.stringify(body),
		credentials: "same-origin",
	});
	return readJsonOk<T>(res);
}

export function signup(req: SignupRequest): Promise<SignupResponse> {
	return postJson<SignupResponse>("/api/signup", req);
}

export function signin(req: SigninRequest): Promise<SigninResponse> {
	return postJson<SigninResponse>("/api/signin", req);
}

export function verifyConfirm(req: {
	token: string;
	password: string;
}): Promise<{ ok: true; email: string }> {
	return postJson("/api/verify/confirm", req);
}

export function resendVerification(req: {
	email: string;
	turnstileToken?: string;
}): Promise<SignupResponse> {
	return postJson("/api/verify/resend", req);
}

export interface ResetRequestBody {
	email: string;
	turnstileToken?: string;
}

export interface ResetRequestResponse {
	ok: true;
	email: string;
	// dev fallback。本番では返らない。
	devResetUrl?: string;
}

export interface ResetConfirmBody {
	token: string;
	password: string;
}

export interface ResetConfirmResponse {
	ok: true;
}

export function resetRequest(
	req: ResetRequestBody,
): Promise<ResetRequestResponse> {
	return postJson<ResetRequestResponse>("/api/reset/request", req);
}

export function resetConfirm(
	req: ResetConfirmBody,
): Promise<ResetConfirmResponse> {
	return postJson<ResetConfirmResponse>("/api/reset/confirm", req);
}

export interface Consent {
	handle: string;
	clientName: string;
	clientDomain: string | null;
	redirectHost: string;
	redirectIsLoopback: boolean;
	scopes: string[];
	app: string;
	account: { id: string; email: string };
}

export function beginConsent(
	query: string,
): Promise<{ redirectTo?: string; consent?: Consent }> {
	return postJson("/api/oauth/consent", { query });
}

export function decideConsent(req: {
	handle: string;
	accountId: string;
	approve: boolean;
}): Promise<{ redirectTo: string }> {
	return postJson("/api/oauth/consent/decide", req);
}
