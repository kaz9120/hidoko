// 画面が呼ぶ API。形は app/lib/api.ts が読む。

import * as z from "zod";
import { ARTICLE, importNote, noteKey } from "./notes/import";
import { type Limits, PLANS, type Plan } from "./plans";
import {
	type FileInfo,
	MAX_ASSET,
	MAX_TEXT,
	type Store,
	StoreError,
	type Work,
} from "./store";
import { previewUrl } from "./talks/check";
import {
	assetUrl,
	publish,
	type Release,
	releaseOf,
	unpublish,
} from "./talks/release";
import type { Env } from "./types";
import { viewingOf } from "./viewing";
import { createWork } from "./works";

export interface WorkItem {
	id: string;
	kind: "article" | "talk";
	title: string;
	date: string | null;
	updatedAt: number;
}

export interface TextFile {
	path: string;
	body: string;
	/** 書き戻すときに渡す。その間に誰かが書き換えていたら断られる */
	updatedAt: number;
}

export interface WorkDetail extends WorkItem {
	tags: string[];
	cover: string | null;
	url: string | null;
	/** 画像のパス → URL */
	assets: Record<string, string>;
	/** 記事の本文 */
	article: TextFile | null;
	talk: {
		previewUrl: string;
		published: {
			url: string;
			slug: string;
			listed: boolean;
			/** 公開したあとに直したか */
			outdated: boolean;
			/** 画像と PDF を作り終えたか */
			ready: boolean;
		} | null;
	} | null;
}

export interface PlanDetail {
	plan: Plan;
	used: { storage: number; checks: number };
	limits: Record<Plan, Limits>;
}

const toItem = (work: Work): WorkItem => ({
	id: work.id,
	kind: work.kind as WorkItem["kind"],
	title: work.title,
	date: work.date,
	updatedAt: work.updated_at,
});

const publishedOf = (env: Env, release: Release, files: FileInfo[]) => ({
	url: `${env.SLIDES_ORIGIN}/${release.slug}/`,
	slug: release.slug,
	listed: release.listed === 1,
	outdated: files.some((f) => f.updated_at > release.snapshot_at),
	ready: release.pages !== null,
});

async function detail(env: Env, store: Store, id: string): Promise<WorkDetail> {
	const work = await store.get(id);
	const files = await store.files(id);
	const isTalk = work.kind === "talk";
	const [article, release] = await Promise.all([
		work.kind === "article" ? store.find(id, ARTICLE) : null,
		isTalk ? releaseOf(env, id) : null,
	]);
	return {
		...toItem(work),
		tags: work.tags,
		cover: work.cover,
		url: work.url,
		assets: Object.fromEntries(
			files.flatMap((f) => (f.asset ? [[f.path, assetUrl(env)(f.asset)]] : [])),
		),
		article:
			work.kind === "article"
				? {
						path: ARTICLE,
						body: article?.body ?? "",
						updatedAt: article?.updated_at ?? 0,
					}
				: null,
		talk: isTalk
			? {
					previewUrl: previewUrl(env, work.preview_key),
					published: release && publishedOf(env, release, files),
				}
			: null,
	};
}

const title = z.string().trim().min(1).max(200);
const date = z.iso.date().nullable();
const CreateBody = z.object({ kind: z.enum(["article", "talk"]), title });
const UpdateBody = z.object({
	title: title.optional(),
	tags: z.array(z.string().trim().min(1).max(50)).max(20).optional(),
	cover: z.string().max(200).nullable().optional(),
	url: z
		.url({ protocol: /^https$/ })
		.nullable()
		.optional(),
	date: date.optional(),
});
const ViewBody = z.object({
	state: z.string().max(200).nullable(),
	touched: z.boolean(),
});
const PublishBody = z.object({
	listed: z.boolean(),
	slug: z.string().max(80),
	title,
	description: z.string().max(500),
	date,
	event: z.string().max(200).nullable(),
});

async function bodyOf<T>(request: Request, schema: z.ZodType<T>): Promise<T> {
	const parsed = schema.safeParse(await request.json().catch(() => null));
	if (!parsed.success) throw new StoreError("invalid", "body");
	return parsed.data;
}

/** 大きすぎるものは、読み込む前に断る */
export async function bytesOf(
	request: Request,
	max: number,
): Promise<Uint8Array> {
	if (Number(request.headers.get("content-length") ?? 0) > max) {
		throw new StoreError("too_large", "too large");
	}
	const bytes = new Uint8Array(await request.arrayBuffer());
	if (bytes.byteLength > max) throw new StoreError("too_large", "too large");
	return bytes;
}

type Handler = (context: {
	request: Request;
	env: Env;
	store: Store;
	params: URLSearchParams;
	id: string;
}) => Promise<unknown>;

const required = (params: URLSearchParams, name: string) => {
	const value = params.get(name);
	if (!value) throw new StoreError("invalid", name);
	return value;
};

const ROUTES: Record<string, Handler> = {
	"GET works": async ({ store, params }) => ({
		works: (await store.list({ query: params.get("q") ?? undefined })).map(
			toItem,
		),
	}),
	"POST works": async ({ request, store }) => {
		const { kind, title } = await bodyOf(request, CreateBody);
		return { id: (await createWork(store, kind, title)).id };
	},
	"GET works/:id": ({ env, store, id }) => detail(env, store, id),
	"PATCH works/:id": async ({ request, store, id }) => {
		await store.update(id, await bodyOf(request, UpdateBody));
	},
	// いま見ているところ。AI に「これ」がどれかを教える
	"PUT works/:id/view": async ({ request, env, store, id }) => {
		const { state, touched } = await bodyOf(request, ViewBody);
		await viewingOf(env, store.userId).see({ workId: id, state }, touched);
	},
	"DELETE works/:id": ({ store, id }) => store.remove(id),
	"PUT works/:id/file": async ({ request, store, id, params }) => {
		const bytes = await bytesOf(request, MAX_TEXT * 4);
		const file = await store.write(
			id,
			required(params, "path"),
			new TextDecoder().decode(bytes),
			Number(required(params, "base")),
		);
		return { updatedAt: file.updated_at };
	},
	"DELETE works/:id/file": ({ store, id, params }) =>
		store.removeFile(id, required(params, "path")),
	"POST works/:id/assets": async ({ request, env, store, id, params }) => {
		const path = required(params, "path");
		const file = await store.putAsset(
			id,
			path,
			await bytesOf(request, MAX_ASSET),
		);
		return { path, url: assetUrl(env)(file.asset ?? "") };
	},
	// note に公開したあと、公開した中身をこの作品に取り込む
	"POST works/:id/note": async ({ request, store, id }) => {
		const { url } = await bodyOf(request, z.object({ url: z.string() }));
		noteKey(url);
		await store.update(id, { url });
		await importNote(store, url);
	},
	"POST works/:id/publish": async ({ request, env, store, id }) => {
		await publish(env, store, id, await bodyOf(request, PublishBody));
	},
	"DELETE works/:id/publish": ({ env, store, id }) => unpublish(env, store, id),
	"GET plan": async ({ store }): Promise<PlanDetail> => ({
		...(await store.usage()),
		limits: PLANS,
	}),
	"GET guides": async ({ store }) => {
		const { id } = await store.guides();
		const files = await store.files(id);
		return {
			id,
			files: await Promise.all(
				files
					.filter((f) => !f.asset)
					.map(async (f): Promise<TextFile> => {
						const { body, updated_at } = await store.read(id, f.path);
						return { path: f.path, body: body ?? "", updatedAt: updated_at };
					}),
			),
		};
	},
};

const STATUS: Record<StoreError["code"], number> = {
	not_found: 404,
	invalid: 400,
	conflict: 409,
	too_large: 413,
	over_plan: 507,
};

/** /api/ の下。ログインと利用の許可は、呼ぶ側で確かめてある */
export async function api(
	request: Request,
	env: Env,
	store: Store,
): Promise<Response> {
	const url = new URL(request.url);
	const [resource = "", id, ...rest] = url.pathname
		.slice("/api/".length)
		.split("/");
	const pattern = [resource, ...(id ? [":id"] : []), ...rest].join("/");
	const key = `${request.method} ${pattern}`;
	const handler = Object.hasOwn(ROUTES, key) ? ROUTES[key] : undefined;
	if (!handler) return Response.json({ error: "not_found" }, { status: 404 });
	try {
		const result = await handler({
			request,
			env,
			store,
			params: url.searchParams,
			id: id ?? "",
		});
		return result === undefined
			? new Response(null, { status: 204 })
			: Response.json(result);
	} catch (err) {
		if (!(err instanceof StoreError)) throw err;
		return Response.json(
			{ error: err.code, detail: err.message },
			{ status: STATUS[err.code] },
		);
	}
}
