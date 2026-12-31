// スライドの公開。公開した時点の中身を写すので、そのあと作品を直しても、公開したものは変わらない。

import { DurableObject } from "cloudflare:workers";
import { randomToken } from "login";
import { deletePrefix, type Store, StoreError } from "../store";
import type { Env } from "../types";
import { frameNames, withShots } from "./capture";
import { type DeckFile, deckScript, sourceProblems } from "./compile";
import { talkText } from "./text";

export interface Release {
	work_id: string;
	slug: string;
	listed: number;
	version: string;
	title: string;
	description: string;
	date: string | null;
	event: string | null;
	tag: string | null;
	pages: number | null;
	published_at: number;
	snapshot_at: number;
}

export interface PublishInput {
	listed: boolean;
	/** 全員に見せるときの URL。リンクだけのときは、推測できない文字列にする */
	slug: string;
	title: string;
	description: string;
	date: string | null;
	event: string | null;
}

export const releaseKey = (r: Pick<Release, "work_id" | "version">) =>
	`r/${r.work_id}/${r.version}`;

export const assetUrl = (env: Env) => (key: string) =>
	`${env.SLIDES_ORIGIN}/_a/${key.replace(/^a\//, "")}`;

export async function deckFiles(env: Env, workId: string): Promise<DeckFile[]> {
	const { results } = await env.DB.prepare(
		// 変えたあとの js があるものは、元の文字を読まない
		`SELECT path, CASE WHEN js IS NULL THEN body END AS body, asset, js, error FROM files
		WHERE work_id = ? ORDER BY path`,
	)
		.bind(workId)
		.all<DeckFile>();
	return results;
}

export async function releaseOf(
	env: Env,
	workId: string,
): Promise<Release | null> {
	return env.DB.prepare("SELECT * FROM releases WHERE work_id = ?")
		.bind(workId)
		.first<Release>();
}

export async function publish(
	env: Env,
	store: Store,
	workId: string,
	input: PublishInput,
): Promise<Release> {
	const work = await store.get(workId);
	if (work.kind !== "talk") {
		throw new StoreError("invalid", "Only slides can be published.");
	}
	const now = Date.now();
	const files = await deckFiles(env, workId);
	const problems = sourceProblems(files);
	if (problems.length > 0) {
		throw new StoreError("invalid", problems.join("\n"));
	}
	const old = await releaseOf(env, workId);
	const slug = input.listed
		? input.slug
		: old && !old.listed
			? old.slug
			: randomToken().slice(0, 22);
	if (input.listed && !/^[a-z0-9][a-z0-9-]{1,79}$/.test(slug)) {
		throw new StoreError("invalid", "slug");
	}
	const taken = await env.DB.prepare(
		"SELECT 1 FROM releases WHERE slug = ? AND work_id != ?",
	)
		.bind(slug, workId)
		.first();
	if (taken) throw new StoreError("conflict", "slug");

	const version = randomToken().slice(0, 16);
	await env.FILES.put(
		`${releaseKey({ work_id: workId, version })}/deck.js`,
		deckScript(files, work.date, assetUrl(env)),
		{ httpMetadata: { contentType: "text/javascript; charset=utf-8" } },
	);
	await env.DB.prepare(
		`INSERT OR REPLACE INTO releases (work_id, slug, listed, version, title, description, date, event, tag, pages, published_at, snapshot_at)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?)`,
	)
		.bind(
			workId,
			slug,
			input.listed ? 1 : 0,
			version,
			input.title,
			input.description,
			input.date,
			input.event,
			work.tags[0] ?? null,
			// 公開し直しても、最初に公開した日時は変えない
			old?.published_at ?? now,
			now,
		)
		.run();
	if (input.date && input.date !== work.date) {
		await store.update(workId, { date: input.date });
	}
	await env.RELEASE_FILES.get(env.RELEASE_FILES.idFromName(workId)).start(
		workId,
	);
	return (await releaseOf(env, workId)) as Release;
}

export async function unpublish(env: Env, store: Store, workId: string) {
	await store.get(workId);
	await env.DB.prepare("DELETE FROM releases WHERE work_id = ?")
		.bind(workId)
		.run();
	await deletePrefix(env.FILES, `r/${workId}/`);
}

/**
 * 公開したスライドの、リンクの画像、全文、PDF を作る。何十枚も撮って時間がかかるので、
 * 公開の返事を待たせずに、alarm で動かす。失敗すると、間を空けて数回やり直される。
 */
export class ReleaseFiles extends DurableObject<Env> {
	async start(workId: string): Promise<void> {
		await this.ctx.storage.put("workId", workId);
		await this.ctx.storage.setAlarm(Date.now());
	}

	override async alarm(): Promise<void> {
		const workId = await this.ctx.storage.get<string>("workId");
		const release = workId && (await releaseOf(this.env, workId));
		if (!release) return;
		const { env } = this;
		const key = releaseKey(release);
		const url = `${env.SLIDES_ORIGIN}/${release.slug}/`;
		const put = (name: string, body: string | Uint8Array, type: string) =>
			env.FILES.put(`${key}/${name}`, body, {
				httpMetadata: { contentType: type },
			});

		await withShots(env, url, async (shots) => {
			await put(
				"talk.md",
				talkText(shots.talk, url, await shots.texts()),
				"text/markdown; charset=utf-8",
			);
			const names = frameNames(shots.talk);
			for (const [i, name] of names.entries()) {
				const image = Uint8Array.from(
					atob(await shots.shoot(name, "png")),
					(c) => c.charCodeAt(0),
				);
				await put(`${i + 1}.png`, image, "image/png");
			}
			await put("slides.pdf", await shots.pdf(), "application/pdf");
			// 撮っている間に公開し直されていたら、新しいほうの分が続けて作られる
			await env.DB.prepare(
				"UPDATE releases SET pages = ? WHERE work_id = ? AND version = ?",
			)
				.bind(names.length, release.work_id, release.version)
				.run();
		});
		await this.removeOld(release.work_id);
	}

	/** 公開し直す前の版を消す */
	private async removeOld(workId: string) {
		const current = await releaseOf(this.env, workId);
		const page = await this.env.FILES.list({
			prefix: `r/${workId}/`,
			delimiter: "/",
		});
		for (const prefix of page.delimitedPrefixes) {
			if (!current || prefix !== `${releaseKey(current)}/`) {
				await deletePrefix(this.env.FILES, prefix);
			}
		}
	}
}
