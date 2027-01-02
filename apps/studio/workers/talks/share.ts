// スライドとテーマの共有。見せるのは下書きそのもので、直すとすぐに変わる。
// 時間のかかる画像、全文、PDF だけは、直し終わって落ち着いてから裏で作り直す。

import { DurableObject } from "cloudflare:workers";
import { randomToken } from "login";
import { deletePrefix, type Store, StoreError } from "../store";
import type { Env } from "../types";
import { DeckError, frameNames, withShots } from "./capture";
import { deckScript, sourceProblems } from "./compile";
import { assetUrl, sharedDeckUrl, sharedFiles } from "./deck";
import { talkText } from "./text";

export interface Share {
	work_id: string;
	id: string;
	active: number;
	title: string;
	description: string;
	files: string | null;
	pages: number | null;
	snapshot_at: number | null;
}

export interface ShareInput {
	title: string;
	description: string;
	date: string | null;
}

export const shareUrl = (env: Env, id: string) =>
	`${env.PUBLIC_ORIGIN}/s/${id}/`;

/** 共有している作品。止めていれば null */
export const shareOf = (env: Env, workId: string) =>
	env.DB.prepare("SELECT * FROM shares WHERE work_id = ? AND active = 1")
		.bind(workId)
		.first<Share>();

export const shareById = (env: Env, id: string) =>
	env.DB.prepare("SELECT * FROM shares WHERE id = ? AND active = 1")
		.bind(id)
		.first<Share>();

export async function share(
	env: Env,
	store: Store,
	workId: string,
	input: ShareInput,
): Promise<void> {
	const work = await store.get(workId);
	if (work.kind !== "talk" && work.kind !== "theme") {
		throw new StoreError("invalid", "Only slides and themes can be shared.");
	}
	const problems = sourceProblems(await sharedFiles(env, workId));
	if (problems.length > 0) {
		throw new StoreError("invalid", problems.join("\n"));
	}
	// リンクから足したものは、もとのリンクを渡してもらう。
	// 禁止と同時に頼まれても共有が残らないように、確かめるのと書くのを 1 つの文にする
	const shared = await env.DB.prepare(
		`INSERT INTO shares (work_id, id, active, title, description)
		SELECT id, ?, 1, ?, ? FROM works WHERE id = ? AND no_sharing = 0 AND source_id IS NULL
		ON CONFLICT (work_id) DO UPDATE SET active = 1, title = excluded.title, description = excluded.description
		RETURNING id`,
	)
		.bind(randomToken().slice(0, 22), input.title, input.description, workId)
		.first();
	if (!shared) throw new StoreError("invalid", "This theme can't be shared.");
	if (input.date && input.date !== work.date) {
		await store.update(workId, { date: input.date });
	}
	await env.RELEASE_FILES.get(env.RELEASE_FILES.idFromName(workId)).start(
		workId,
	);
}

/** テーマを共有させないようにする、または戻す。共有していれば止める */
export async function setSharingAllowed(
	env: Env,
	store: Store,
	workId: string,
	allowed: boolean,
) {
	const { kind } = await store.get(workId);
	if (kind !== "theme") {
		throw new StoreError("invalid", "Only themes have this setting.");
	}
	await store.update(workId, { no_sharing: allowed ? 0 : 1 });
	if (!allowed) await stopSharing(env, store, workId);
}

/** 共有を止める。URL は、もう一度共有するときのために残す */
export async function stopSharing(env: Env, store: Store, workId: string) {
	await store.get(workId);
	await env.DB.prepare(
		"UPDATE shares SET active = 0, files = NULL, pages = NULL, snapshot_at = NULL WHERE work_id = ?",
	)
		.bind(workId)
		.run();
	await deletePrefix(env.FILES, `s/${workId}/`);
}

const text = (value: unknown) => (typeof value === "string" ? value : "");

const MINUTE = 60_000;
/** 直し終わったとみなすまで待つ時間 */
const QUIET = 5 * MINUTE;
/** 直し続けていても、ここまでには作り直す */
const AT_MOST = 30 * MINUTE;

/**
 * 共有したスライドの、リンクの画像、全文、PDF を作る。何十枚も撮って時間がかかるので、
 * 共有や保存の返事を待たせずに、alarm で動かす。失敗すると、間を空けて数回やり直される。
 */
export class ReleaseFiles extends DurableObject<Env> {
	async start(workId: string): Promise<void> {
		await this.ctx.storage.put("workId", workId);
		await this.ctx.storage.setAlarm(Date.now());
	}

	/** 共有中の作品を直した（store.ts が呼ぶ） */
	async edited(workId: string): Promise<void> {
		const now = Date.now();
		const since = (await this.ctx.storage.get<number>("since")) ?? now;
		await this.ctx.storage.put({ workId, since });
		await this.ctx.storage.setAlarm(Math.min(now + QUIET, since + AT_MOST));
	}

	override async alarm(): Promise<void> {
		const workId = await this.ctx.storage.get<string>("workId");
		await this.ctx.storage.delete("since");
		const { env } = this;
		const work =
			workId &&
			(await env.DB.prepare(
				`SELECT works.id, works.date, shares.id AS share_id, shares.title, shares.description
				FROM works JOIN shares ON work_id = works.id WHERE works.id = ? AND active = 1`,
			)
				.bind(workId)
				.first<{
					id: string;
					date: string | null;
					share_id: string;
					title: string;
					description: string;
				}>());
		if (!work) return;
		const snapshotAt = Date.now();
		const files = await sharedFiles(env, work.id);
		// 書いている途中のもの。直ると、また呼ばれる
		if (sourceProblems(files).length > 0) return;

		const key = `s/${work.id}/${randomToken().slice(0, 16)}`;
		const put = (name: string, body: string | Uint8Array, type: string) =>
			env.FILES.put(`${key}/${name}`, body, {
				httpMetadata: { contentType: type },
			});
		try {
			// PDF には開いた URL が残りうるので、書きかけの（本人だけの）URL では撮らない
			await withShots(env, sharedDeckUrl(env, work.share_id), async (shots) => {
				// 書いた人のコードの値なので、文字とは限らない。題がなければ前のものを使う
				const talk = {
					...shots.talk,
					title: text(shots.talk.title) || work.title,
					description: text(shots.talk.description),
				};
				await put(
					"talk.md",
					talkText(talk, shareUrl(env, work.share_id), await shots.texts()),
					"text/markdown; charset=utf-8",
				);
				const names = frameNames(talk);
				for (const [i, name] of names.entries()) {
					const image = Uint8Array.from(
						atob(await shots.shoot(name, "png")),
						(c) => c.charCodeAt(0),
					);
					await put(`${i + 1}.png`, image, "image/png");
				}
				await put("slides.pdf", await shots.pdf(), "application/pdf");
				await put(
					"deck.js",
					deckScript(files, work.date, assetUrl(env)),
					"text/javascript; charset=utf-8",
				);
				// 撮っている間に止められていたら、何も変えない
				await env.DB.prepare(
					`UPDATE shares SET title = ?, description = ?, files = ?, pages = ?, snapshot_at = ?
					WHERE work_id = ? AND active = 1`,
				)
					.bind(
						talk.title,
						talk.description,
						key,
						names.length,
						snapshotAt,
						work.id,
					)
					.run();
			});
		} catch (err) {
			// 作品のコードが動かない。やり直しても同じなので、前に作ったものを残す
			if (!(err instanceof DeckError)) throw err;
		} finally {
			await this.removeOld(work.id);
		}
	}

	/** いま使っていないものを消す */
	private async removeOld(workId: string) {
		const current = await shareOf(this.env, workId);
		const page = await this.env.FILES.list({
			prefix: `s/${workId}/`,
			delimiter: "/",
		});
		for (const prefix of page.delimitedPrefixes) {
			if (prefix !== `${current?.files}/`) {
				await deletePrefix(this.env.FILES, prefix);
			}
		}
	}
}
