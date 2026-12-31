// SPA から Worker の /api/* を呼ぶラッパ。サーバー側のレスポンス型をここに集約する。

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
	// signin 完了後の遷移先（/oauth/return?next=… か /signin?email=… のどちらか）。
	redirectTo: string;
}

export interface ApiErrorBody {
	ok: false;
	error: string;
	code?: string;
}

export class ApiError extends Error {
	code: string | undefined;
	status: number;
	constructor(status: number, message: string, code?: string) {
		super(message);
		this.code = code;
		this.status = status;
	}
}

export async function postJson<T>(path: string, body: unknown): Promise<T> {
	const res = await fetch(path, {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify(body),
		credentials: "same-origin",
	});
	const text = await res.text();
	let parsed: unknown = null;
	try {
		parsed = text ? JSON.parse(text) : null;
	} catch {
		// ignore — fall through to error
	}
	if (!res.ok || !parsed || typeof parsed !== "object") {
		const body = (parsed ?? {}) as Partial<ApiErrorBody>;
		throw new ApiError(
			res.status,
			body.error ?? `HTTP ${res.status}`,
			body.code,
		);
	}
	const obj = parsed as { ok?: boolean };
	if (obj.ok !== true) {
		const body = parsed as Partial<ApiErrorBody>;
		throw new ApiError(
			res.status,
			body.error ?? `HTTP ${res.status}`,
			body.code,
		);
	}
	return parsed as T;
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
	appName: string;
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
