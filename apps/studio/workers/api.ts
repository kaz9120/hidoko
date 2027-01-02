// 画面が呼ぶ API。形は app/lib/api.ts が読む。

import * as z from "zod";
import { ARTICLE, importNote, noteKey } from "./notes/import";
import { type Limits, PLANS, type Plan } from "./plans";
import {
	MAX_ASSET,
	MAX_TEXT,
	type Store,
	StoreError,
	type Work,
} from "./store";
import { STORYBOARD } from "./talks/compile";
import { assetUrl, draftUrl, playUrl, sharedDeckUrl } from "./talks/deck";
import {
	setSharingAllowed,
	share,
	shareOf,
	shareUrl,
	stopSharing,
} from "./talks/share";
import { addTheme, sharedTheme, themesOf } from "./themes";
import type { Env } from "./types";
import { viewingOf } from "./viewing";
import { createWork, retitle } from "./works";

export interface WorkItem {
	id: string;
	kind: "article" | "talk" | "theme";
	title: string;
	date: string | null;
	updatedAt: number;
	/** 一覧に出す 1 枚目。スライドだけにある */
	coverUrl?: string;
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
	/** スライド。テーマでは、見本に当てたもの */
	talk: {
		/** 書きかけを再生するページと、画面に埋め込む中身 */
		playUrl: string;
		draftUrl: string;
		shared: {
			url: string;
			/** リンクの画像と PDF を作り終えたか */
			ready: boolean;
		} | null;
		/** 選んだテーマ。前に作ったスライドは、自分の中に持っていることがある */
		themeId: string | null;
		storyboard: TextFile | null;
		/** 絵コンテのほかの文章。話す中身の案や、話した記録など */
		docs: string[];
	} | null;
	theme: ThemeState | null;
}

export interface ThemeState {
	/** もとの共有のリンクの ID。自分で作ったテーマなら null */
	sourceId: string | null;
	/** もとのテーマが新しくなっている */
	outdated: boolean;
	sharingAllowed: boolean;
}

export interface ThemeItem {
	id: string;
	title: string;
	/** 見本の 4 枚 */
	sheetUrl: string;
	outdated: boolean;
}

/** リンクで渡されたテーマ */
export interface SharedTheme {
	title: string;
	sheetUrl: string;
	/** もう足してあれば、そのテーマ */
	mine: string | null;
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

const textFile = (
	path: string,
	file: { body: string | null; updated_at: number } | null,
): TextFile => ({
	path,
	body: file?.body ?? "",
	updatedAt: file?.updated_at ?? 0,
});

async function detail(env: Env, store: Store, id: string): Promise<WorkDetail> {
	const work = await store.get(id);
	const files = await store.files(id);
	const isTheme = work.kind === "theme";
	const isTalk = work.kind === "talk" || isTheme;
	const text = work.kind === "article" ? ARTICLE : isTheme ? null : STORYBOARD;
	const [file, shared, themeChangedAt, outdated, draft] = await Promise.all([
		text ? store.find(id, text) : null,
		isTalk ? shareOf(env, id) : null,
		work.theme_id ? store.filesChangedAt(work.theme_id) : 0,
		work.source_id ? store.outdatedThemes() : null,
		draftUrl(env, work),
	]);
	// テーマを直したときも、スライドを映し直し、共有の画像を作り直す
	const updatedAt = Math.max(work.updated_at, themeChangedAt);
	return {
		...toItem(work),
		updatedAt,
		tags: work.tags,
		cover: work.cover,
		url: work.url,
		assets: Object.fromEntries(
			files.flatMap((f) => (f.asset ? [[f.path, assetUrl(env)(f.asset)]] : [])),
		),
		article: work.kind === "article" ? textFile(ARTICLE, file) : null,
		talk: isTalk
			? {
					playUrl: playUrl(env, work.preview_key),
					draftUrl: draft,
					shared: shared && {
						url: shareUrl(env, shared.id),
						// 直す前の画像と PDF が残っている間も、まだとする
						ready: (shared.snapshot_at ?? 0) >= updatedAt,
					},
					themeId: work.theme_id,
					storyboard: file && textFile(STORYBOARD, file),
					docs: isTheme
						? []
						: files
								.map((f) => f.path)
								.filter((p) => p.endsWith(".md") && p !== STORYBOARD),
				}
			: null,
		theme: isTheme
			? {
					sourceId: work.source_id,
					outdated: outdated?.has(id) ?? false,
					sharingAllowed: !work.no_sharing,
				}
			: null,
	};
}

/** 一覧に並べる、動かない姿。中身が変わったら開き直すように、更新日時を付ける */
const stillUrl = (deck: string, view: "sheet" | "cover", updatedAt: number) =>
	`${deck}?${view}&v=${updatedAt}`;

/** スライドには、1 枚目を付ける。テーマを直したときも、映し直す */
async function items(env: Env, store: Store, works: Work[]) {
	const hasTalk = works.some((w) => w.kind === "talk");
	const themes = hasTalk ? await store.list({ kind: "theme" }) : [];
	const changedAt = new Map(themes.map((t) => [t.id, t.updated_at]));
	return Promise.all(
		works.map(async (work): Promise<WorkItem> => {
			if (work.kind !== "talk") return toItem(work);
			const themed = changedAt.get(work.theme_id ?? "") ?? 0;
			const version = Math.max(work.updated_at, themed);
			const coverUrl = stillUrl(await draftUrl(env, work), "cover", version);
			return { ...toItem(work), coverUrl };
		}),
	);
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
	theme_id: z.string().optional(),
});
const ViewBody = z.object({
	// 枠の中のコードが送ってくる値で、AI にそのまま渡る。スライドの名前の形だけを通す
	state: z
		.string()
		.max(80)
		.regex(/^[\p{L}\p{N}_-]+\/\d+$/u)
		.nullable()
		.catch(null),
	touched: z.boolean(),
});
const ShareBody = z.object({
	title,
	description: z.string().max(500),
	date,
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
	"GET works": async ({ env, store, params }) => ({
		works: await items(
			env,
			store,
			await store.list({ query: params.get("q") ?? undefined }),
		),
	}),
	"POST works": async ({ request, store }) => {
		const { kind, title } = await bodyOf(request, CreateBody);
		return { id: (await createWork(store, kind, title)).id };
	},
	"GET works/:id": ({ env, store, id }) => detail(env, store, id),
	"PATCH works/:id": async ({ request, store, id }) => {
		const change = await bodyOf(request, UpdateBody);
		if (change.title) await retitle(store, id, change.title);
		await store.update(id, change);
	},
	// いま見ているところ。AI に「これ」がどれかを教える
	"PUT works/:id/view": async ({ request, env, store, id }) => {
		const { state, touched } = await bodyOf(request, ViewBody);
		await viewingOf(env, store.userId).see({ workId: id, state }, touched);
	},
	"DELETE works/:id": ({ store, id }) => store.remove(id),
	"GET works/:id/file": async ({ store, id, params }) => {
		const path = required(params, "path");
		return textFile(path, await store.read(id, path));
	},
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
	"POST works/:id/share": async ({ request, env, store, id }) => {
		await share(env, store, id, await bodyOf(request, ShareBody));
	},
	"DELETE works/:id/share": ({ env, store, id }) => stopSharing(env, store, id),
	"PUT works/:id/sharing": async ({ request, env, store, id }) => {
		const { allowed } = await bodyOf(
			request,
			z.object({ allowed: z.boolean() }),
		);
		await setSharingAllowed(env, store, id, allowed);
	},
	"GET themes": async ({ env, store }): Promise<{ themes: ThemeItem[] }> => {
		const [themes, outdated] = await Promise.all([
			themesOf(store),
			store.outdatedThemes(),
		]);
		return {
			themes: await Promise.all(
				themes.map(async (t) => ({
					id: t.id,
					title: t.title,
					sheetUrl: stillUrl(await draftUrl(env, t), "sheet", t.updated_at),
					outdated: outdated.has(t.id),
				})),
			),
		};
	},
	// :id は、共有のリンクの ID
	"GET themes/:id": async ({ env, store, id }): Promise<SharedTheme> => {
		const from = await sharedTheme(env, id);
		const mine =
			from.user_id === store.userId
				? from
				: (await store.list({ kind: "theme" })).find((t) => t.source_id === id);
		return {
			title: from.title,
			sheetUrl: stillUrl(sharedDeckUrl(env, id), "sheet", from.updated_at),
			mine: mine?.id ?? null,
		};
	},
	"POST themes/:id": async ({ env, store, id }) => ({
		id: (await addTheme(env, store, id)).id,
	}),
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
					.map(async (f) => textFile(f.path, await store.read(id, f.path))),
			),
		};
	},
};

const STATUS: Record<StoreError["code"], number> = {
	not_found: 404,
	invalid: 400,
	conflict: 409,
	in_use: 409,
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
