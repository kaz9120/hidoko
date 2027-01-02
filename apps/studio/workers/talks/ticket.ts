// 書きかけを枠の中で開くための、短い間だけ使える URL の鍵。
//
// 枠の中ではほかの人が書いたテーマのコードも動き、自分の URL を読める。そこにずっと使える
// preview_key を入れると、一度漏れただけで、テーマを外したあとも下書きを読まれ続ける。

import type { Work } from "../store";
import type { Env } from "../types";

type Keyed = Pick<Work, "id" | "preview_key">;

const HOUR = 60 * 60_000;

async function sign({ id, preview_key }: Keyed, until: number) {
	const encode = (text: string) => new TextEncoder().encode(text);
	const key = await crypto.subtle.importKey(
		"raw",
		encode(preview_key),
		{ name: "HMAC", hash: "SHA-256" },
		false,
		["sign"],
	);
	const bytes = new Uint8Array(
		await crypto.subtle.sign("HMAC", key, encode(`${id}.${until}`)),
	);
	return Array.from(bytes.slice(0, 16), (b) =>
		b.toString(16).padStart(2, "0"),
	).join("");
}

/** 1 時間から 2 時間使える。読み直すたびに枠を開き直さないように、1 時間は同じものを返す */
export async function ticket(work: Keyed): Promise<string> {
	const until = Math.floor(Date.now() / HOUR) + 2;
	return `${work.id}.${until}.${await sign(work, until)}`;
}

/** 使える鍵なら、開いてよい作品 */
export async function workOfTicket(env: Env, text: string) {
	const [id = "", until = "", signature] = text.split(".");
	if (Number(until) * HOUR <= Date.now()) return null;
	const work = await env.DB.prepare(
		"SELECT id, preview_key, date FROM works WHERE id = ? AND kind IN ('talk', 'theme')",
	)
		.bind(id)
		.first<Keyed & Pick<Work, "date">>();
	// 比べるのは推測できない値から作った署名なので、かかる時間から当てることはできない
	return work && signature === (await sign(work, Number(until))) ? work : null;
}
