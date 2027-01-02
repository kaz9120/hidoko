// note に公開した記事を取り込む。原本（source.json）と、読み書きする article.md と、画像を置く。

import { assetType } from "../paths";
import { MAX_ASSET, type Store, StoreError, type Work } from "../store";
import { toMarkdown } from "./markdown";
import { type Block, type NoteSource, parseNote } from "./parse";

export const ARTICLE = "article.md";
export const SOURCE = "source.json";

const HEADERS = {
	"User-Agent": "brand-studio/1.0",
	Accept: "application/json",
};
const EXTENSIONS: Record<string, string> = {
	"image/png": ".png",
	"image/jpeg": ".jpg",
	"image/gif": ".gif",
	"image/webp": ".webp",
	"image/svg+xml": ".svg",
	"image/avif": ".avif",
};

/** https://note.com/<name>/n/<key> から key を取り出す */
export function noteKey(url: string): string {
	const key = /^https:\/\/note\.com\/[\w-]+\/n\/(n[0-9a-z]+)/.exec(url)?.[1];
	if (!key) {
		throw new StoreError(
			"invalid",
			"Use the URL of a public note article: https://note.com/<name>/n/<id>.",
		);
	}
	return key;
}

/** 記事として変わらないものだけを残す。スキの数や、読む人ごとの値は捨てる */
// biome-ignore lint/suspicious/noExplicitAny: note の API の応答で、形は約束されていない
export function freeze(note: any): NoteSource {
	const keep = Object.fromEntries(
		[
			...["id", "key", "slug", "type", "status", "format", "name"],
			...["description", "body", "separator", "publish_at", "created_at"],
			...["note_url", "price", "is_limited", "is_trial", "eyecatch"],
			...["eyecatch_alt", "eyecatch_width", "eyecatch_height"],
		].map((name) => [name, note[name]]),
	);
	return {
		...(keep as unknown as NoteSource),
		body: note.body ?? "",
		hashtags: (note.hashtag_notes ?? []).map(
			(h: { hashtag: { name: string } }) => h.hashtag.name,
		),
		pictures: note.pictures ?? [],
		embedded_contents: (note.embedded_contents ?? []).map(
			(e: Record<string, unknown>) => ({
				key: e.key,
				url: e.url,
				service: e.service,
				identifier: e.identifier,
				caption: e.caption,
				html_for_embed: e.html_for_embed,
				html_for_display: e.html_for_display,
			}),
		),
		user: { urlname: note.user?.urlname, nickname: note.user?.nickname },
	};
}

const fileName = (url: string) =>
	(new URL(url).pathname.split("/").pop() || "image").replace(/[^\w.-]/g, "_");

/** 画像を 1 枚取ってきて置き、パスを返す */
async function importImage(
	store: Store,
	id: string,
	urls: string[],
): Promise<string> {
	for (const url of urls) {
		const { protocol, hostname } = new URL(url);
		if (protocol !== "https:" || !/(^|\.)st-note\.com$/.test(hostname)) break;
		const res = await fetch(url, { headers: HEADERS });
		if (!res.ok) continue;
		const bytes = new Uint8Array(await res.arrayBuffer());
		if (bytes.byteLength > MAX_ASSET) continue;
		let name = fileName(url);
		if (!assetType(name)) {
			const type = res.headers.get("content-type")?.split(";")[0] ?? "";
			name += EXTENSIONS[type] ?? ".png";
		}
		await store.putAsset(id, `assets/${name}`, bytes);
		return `assets/${name}`;
	}
	throw new Error(`image: ${urls[0]}`);
}

const imagesOf = (blocks: Block[]): string[] =>
	blocks.flatMap((b) =>
		b.kind === "image" ? [b.src] : b.kind === "quote" ? imagesOf(b.blocks) : [],
	);

/** 取り込んだ作品と、取ってこられなかった画像を返す。同じ記事があれば、そこに上書きする */
export async function importNote(
	store: Store,
	url: string,
): Promise<{ work: Work; missing: string[] }> {
	const key = noteKey(url);
	const res = await fetch(`https://note.com/api/v3/notes/${key}`, {
		headers: HEADERS,
	});
	const json = (await res.json().catch(() => null)) as {
		data?: { body?: string | null };
	} | null;
	if (!res.ok || !json?.data?.body) {
		throw new StoreError("not_found", `note.com returned ${res.status}.`);
	}
	const source = freeze(json.data);
	const existing = (await store.list({ kind: "article" })).find((w) =>
		w.url?.endsWith(`/n/${key}`),
	);
	const { id } = existing ?? (await store.create("article", source.name));

	const blocks = parseNote(source);
	const paths = new Map<string, string>();
	const missing: string[] = [];
	let full: StoreError | undefined;
	const bring = async (src: string, urls = [src]) => {
		try {
			paths.set(src, await importImage(store, id, urls));
		} catch (err) {
			console.error("[studio] image import failed", err);
			missing.push(src);
			if (err instanceof StoreError && err.code === "over_plan") full = err;
		}
	};
	for (const src of new Set(imagesOf(blocks))) await bring(src);
	const { eyecatch } = source;
	// 見出し画像の URL は縮めた版を指すので、元の大きさを先に試す
	if (eyecatch) await bring(eyecatch, [eyecatch.split("?")[0] ?? "", eyecatch]);

	await store.write(id, SOURCE, `${JSON.stringify(source, null, 2)}\n`);
	await store.write(
		id,
		ARTICLE,
		toMarkdown(blocks, (src) => paths.get(src) ?? src),
	);
	const work = await store.update(id, {
		title: source.name,
		tags: source.hashtags.map((h) => h.replace(/^#/, "")),
		cover: (eyecatch && paths.get(eyecatch)) || null,
		url: source.note_url,
		date: source.publish_at.slice(0, 10),
	});
	// 文章は取り込んでおき、画像が足りない訳を伝える
	if (full) throw full;
	return { work, missing };
}
