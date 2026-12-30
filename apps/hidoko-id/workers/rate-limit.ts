// Cloudflare の Rate Limiting binding による回数制限。上限は wrangler.jsonc の `ratelimits`。
// 数え方は拠点ごとの概算なので、総当たりや連打を鈍らせるための層として使う。

import { audit } from "./audit";
import { jsonError } from "./routes/helpers";
import { sha256Hex } from "./tokens";
import type { Env } from "./types";

type LimiterName = "RL_IP" | "RL_ACCOUNT" | "RL_MAIL" | "RL_TOKEN";

async function allow(
	env: Env,
	limiter: LimiterName,
	key: string,
): Promise<boolean> {
	try {
		const { success } = await env[limiter].limit({ key });
		if (!success) audit("rate_limited", { limiter });
		return success;
	} catch (err) {
		// 制限の仕組みが落ちてもサインインは止めない。
		console.error("[hidoko-id] rate limiter failed", err);
		return true;
	}
}

/** IPv6 は 1 契約に /64 が丸ごと割り当たるので、上位 64 bit にまとめる。 */
export function clientKey(request: Request): string {
	const ip = request.headers.get("cf-connecting-ip") ?? "unknown";
	if (!ip.includes(":")) return ip;
	const [head = "", tail] = ip.split("::");
	const left = head ? head.split(":") : [];
	const right = tail ? tail.split(":") : [];
	const zeros =
		tail === undefined
			? []
			: Array<string>(Math.max(0, 8 - left.length - right.length)).fill("0");
	return [...left, ...zeros, ...right].slice(0, 4).join(":");
}

export function allowClient(env: Env, request: Request): Promise<boolean> {
	return allow(env, "RL_IP", clientKey(request));
}

/** OAuth のトークンの発行と更新を数える。 */
export function allowTokenClient(env: Env, request: Request): Promise<boolean> {
	return allow(env, "RL_TOKEN", clientKey(request));
}

/** 1 つのアカウントへの試行を数える。攻撃元の IP が散らばっていても効く。 */
export async function allowAccount(env: Env, email: string): Promise<boolean> {
	return allow(env, "RL_ACCOUNT", await sha256Hex(email));
}

/** 1 つの宛先へのメール送信を数える。 */
export async function allowMail(env: Env, email: string): Promise<boolean> {
	return allow(env, "RL_MAIL", await sha256Hex(email));
}

export function tooManyRequests(): Response {
	return jsonError(
		429,
		"試行回数が多すぎる。1 分ほど待ってやり直す",
		"rate_limited",
		{ headers: { "Retry-After": "60" } },
	);
}
