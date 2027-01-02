// 書きかけのスライドを再生するページ。studio.y-kaz.com/p/<key>/。スライドは枠の中で動き、
// 発表者ビューとの同期と全画面は、枠の外（stage/play.ts）が受け持つ。

import type { Env } from "../types";
import { draftUrl, playUrl } from "./deck";
import { framePolicy, HTML, isRead, readOnly, redirect, respond } from "./http";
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
		"SELECT title FROM works WHERE preview_key = ? AND kind = 'talk'",
	)
		.bind(key)
		.first<{ title: string }>();
	if (!work || rest.length > 1 || rest[0]) return null;
	if (rest.length === 0) return redirect(playUrl(env, key), "no-store");
	return respond(
		playPage({
			title: work.title,
			config: {
				view: "play",
				src: draftUrl(env, key),
				root: playUrl(env, key),
			},
			script: `${env.PUBLIC_ORIGIN}/_stage/frame.js?v=${env.CF_VERSION_METADATA.id}`,
		}),
		HTML,
		"no-store",
		{
			"Content-Security-Policy": framePolicy(env),
			"X-Robots-Tag": "noindex",
			// URL を知っている人は開けるので、リンク先に伝えない
			"Referrer-Policy": "no-referrer",
		},
	);
}
