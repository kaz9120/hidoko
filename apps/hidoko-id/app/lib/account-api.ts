// /account 配下から呼ぶ /api/* のラッパ。401 を ApiError として bubble up する。

import { ApiError, postJson, readJsonOk } from "./auth-api";
import { getLocale } from "./locale";

export interface MeResponse {
	ok: true;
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

export interface SessionSummary {
	id: string;
	createdAt: number;
	expiresAt: number;
	lastSeenAt: number | null;
	userAgent: string | null;
	ip: string | null;
	isCurrent: boolean;
}

export interface SessionsResponse {
	ok: true;
	sessions: SessionSummary[];
}

/**
 * サインインし直しが要るエラーなら、サインイン画面へ送って true を返す。済んだら
 * `returnTo` に戻ってくる。
 */
export function redirectForReauth(err: unknown, returnTo: string): boolean {
	if (!(err instanceof ApiError) || err.code !== "reauth_required") {
		return false;
	}
	const params = new URLSearchParams({ return_to: returnTo, reauth: "1" });
	window.location.href = `/signin?${params}`;
	return true;
}

export async function fetchMe(): Promise<MeResponse> {
	const res = await fetch("/api/me", { credentials: "same-origin" });
	return readJsonOk<MeResponse>(res);
}

export async function fetchSessions(): Promise<SessionsResponse> {
	const res = await fetch("/api/sessions", { credentials: "same-origin" });
	return readJsonOk<SessionsResponse>(res);
}

export async function revokeSession(id: string): Promise<void> {
	const res = await fetch(`/api/sessions/${encodeURIComponent(id)}/revoke`, {
		method: "POST",
		credentials: "same-origin",
	});
	await readJsonOk<{ ok: true }>(res);
}

export async function revokeOtherSessions(): Promise<number> {
	const res = await fetch("/api/sessions/revoke-others", {
		method: "POST",
		credentials: "same-origin",
	});
	const json = await readJsonOk<{ ok: true; revoked: number }>(res);
	return json.revoked;
}

export interface Connection {
	id: string;
	clientName: string;
	clientDomain: string | null;
	app: string;
	scopes: string[];
	createdAt: number;
}

export async function fetchConnections(): Promise<Connection[]> {
	const res = await fetch("/api/connections", { credentials: "same-origin" });
	const json = await readJsonOk<{ ok: true; connections: Connection[] }>(res);
	return json.connections;
}

export async function revokeConnection(id: string): Promise<void> {
	const res = await fetch(`/api/connections/${encodeURIComponent(id)}/revoke`, {
		method: "POST",
		credentials: "same-origin",
	});
	await readJsonOk<{ ok: true }>(res);
}

export interface Passkey {
	id: string;
	name: string;
	createdAt: number;
	lastUsedAt: number | null;
}

export async function fetchPasskeys(): Promise<Passkey[]> {
	const res = await fetch("/api/passkeys", { credentials: "same-origin" });
	const json = await readJsonOk<{ ok: true; passkeys: Passkey[] }>(res);
	return json.passkeys;
}

export async function deletePasskey(id: string): Promise<void> {
	const res = await fetch(`/api/passkeys/${encodeURIComponent(id)}`, {
		method: "DELETE",
		// お知らせのメールを、画面と同じ言語で送ってもらう。
		headers: { "Accept-Language": getLocale() },
		credentials: "same-origin",
	});
	await readJsonOk<{ ok: true }>(res);
}

export async function signout(): Promise<void> {
	const res = await fetch("/api/signout", {
		method: "POST",
		credentials: "same-origin",
	});
	if (!res.ok) {
		throw new ApiError(res.status);
	}
}

export interface UpdateProfileBody {
	displayName: string | null;
}

export async function uploadAvatar(image: Blob): Promise<void> {
	const res = await fetch("/api/account/avatar", {
		method: "PUT",
		credentials: "same-origin",
		body: image,
	});
	await readJsonOk<{ ok: true }>(res);
}

export async function deleteAvatar(): Promise<void> {
	const res = await fetch("/api/account/avatar", {
		method: "DELETE",
		credentials: "same-origin",
	});
	await readJsonOk<{ ok: true }>(res);
}

export async function updateProfile(body: UpdateProfileBody): Promise<void> {
	const res = await fetch("/api/account", {
		method: "PATCH",
		headers: { "Content-Type": "application/json" },
		credentials: "same-origin",
		body: JSON.stringify(body),
	});
	await readJsonOk<{ ok: true }>(res);
}

export interface ChangePasswordBody {
	currentPassword?: string;
	newPassword: string;
}

export async function changePassword(body: ChangePasswordBody): Promise<void> {
	const res = await fetch("/api/account/password", {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		credentials: "same-origin",
		body: JSON.stringify(body),
	});
	await readJsonOk<{ ok: true }>(res);
}

export interface RequestEmailChangeBody {
	newEmail: string;
}

export interface RequestEmailChangeResponse {
	ok: true;
	newEmail: string;
	devVerifyUrl?: string;
}

export async function requestEmailChange(
	body: RequestEmailChangeBody,
): Promise<RequestEmailChangeResponse> {
	return postJson("/api/account/email", body);
}

export interface DeleteAccountBody {
	confirmEmail: string;
}

export async function deleteAccount(body: DeleteAccountBody): Promise<void> {
	const res = await fetch("/api/account", {
		method: "DELETE",
		headers: { "Content-Type": "application/json" },
		credentials: "same-origin",
		body: JSON.stringify(body),
	});
	await readJsonOk<{ ok: true }>(res);
}
