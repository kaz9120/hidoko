// 書きかけのスライドを再生するページ。studio.y-kaz.com/p/<key>/。スライドは枠の中で動き、
// 発表者ビューとの同期と全画面は、枠の外（stage/play.ts）が受け持つ。

import type { Work } from "../store";
import type { Env } from "../types";
import { draftUrl, playUrl } from "./deck";
import {
	HTML,
	isRead,
	outerHeaders,
	readOnly,
	redirect,
	respond,
} from "./http";
import { playPage } from "./pages";

/** path は /p/ のあと。ないものは null */
export async function playTalk(
	request: Request,
	env: Env,
	path: string,
): Promise<Response | null> {
	if (!isRead(request)) return readOnly();
	const [key = "", ...rest] = path.split("/");
	const work = await env.DB.prepare(
		"SELECT id, preview_key, title FROM works WHERE preview_key = ? AND kind IN ('talk', 'theme')",
	)
		.bind(key)
		.first<Pick<Work, "id" | "preview_key" | "title">>();
	if (!work || rest.length > 1 || rest[0]) return null;
	if (rest.length === 0) return redirect(playUrl(env, key), "no-store");
	return respond(
		playPage({
			title: work.title,
			config: {
				view: "play",
				src: await draftUrl(env, work),
				root: playUrl(env, key),
			},
			script: `${env.PUBLIC_ORIGIN}/_stage/frame.js?v=${env.CF_VERSION_METADATA.id}`,
		}),
		HTML,
		"no-store",
		{
			...outerHeaders(env),
			"X-Robots-Tag": "noindex",
			// URL を知っている人は開けるので、リンク先に伝えない
			"Referrer-Policy": "no-referrer",
		},
	);
}
