// MCP サーバー。つないだ AI アシスタントが、作品を読み書きし、スライドを見て直す。
// 公開と作品の削除は、本人が画面で押す。ここには置かない。

import { OAuthResourceServer } from "@cloudflare/workers-oauth-provider";
import { createMcpHandler, McpServer } from "@modelcontextprotocol/server";
import * as z from "zod";
import { getCopy } from "../app/copy";
import { ARTICLE, importNote } from "./notes/import";
import { articleStats, lintArticle } from "./notes/lint";
import { assetType, isSvg } from "./paths";
import { MAX_TEXT, Store, StoreError, type Work } from "./store";
import { DeckError, MOTION_TIMES, withShots } from "./talks/capture";
import { checkTalk } from "./talks/check";
import { sourceProblems } from "./talks/compile";
import { assetUrl, deckFiles, draftUrl, playUrl } from "./talks/deck";
import reference from "./talks/reference.txt";
import { shareOf, shareUrl } from "./talks/share";
import type { Env } from "./types";
import { viewingOf } from "./viewing";
import { createWork } from "./works";

const METADATA_PATH = "/.well-known/oauth-protected-resource/mcp";

export const isMcpPath = (pathname: string) =>
	pathname === "/mcp" || pathname === METADATA_PATH;

/** トークンの宛先。画面のトークンとは分け、互いに使えないようにする */
const mcpResourceOf = (env: Env) => `${env.PUBLIC_ORIGIN}/mcp`;

const READ_CHARACTERS = 60_000;
const MAX_IMAGE = 3_500_000;
const MAX_FRAMES = 6;

// 説明を読むのは AI なので英語で書き、答える言語は利用者に合わせてもらう
const INSTRUCTIONS = `Brand Studio keeps the articles and slides of the signed-in user. You do the writing with these tools, and the user reads, edits, and shares in the app.

- Reply and write in the language the user writes in.
- Before writing or editing, call list_works and read the "guides" that fit the job ("about" is the first line of each). They hold what only this user can decide, such as voice, brand, and taste, and they win over your defaults and any skill.
- An article is ${ARTICLE} (Markdown, without a title heading; the title, tags and cover are set with update_work) plus images in assets/. Articles with a url are already public on note.com. Don't rewrite them unless the user asks.
- A talk is React code. Call get_slides_reference before you touch one.
- The work's page follows your changes within seconds. Give the user its link as soon as you create a work, so they can watch and talk about it.
- When the user says "this slide" or "this article", userIsViewing in list_works and get_work tells you which one. state is "scene/step". It is missing when no page is open; then ask.
- Never invent facts, numbers, or feelings. If something is missing, ask the user.
- Overwritten and deleted files stay as versions. Use list_versions and read_file to get text back.
- You can't share or delete a work. Point the user to the work's page for that.
- While a talk is shared, everyone with the link sees your changes at once. Keep it working, and say so before a big rewrite.`;

const text = (value: unknown) => ({
	type: "text" as const,
	text: typeof value === "string" ? value : JSON.stringify(value),
});
const image = (data: string, mimeType: string) => ({
	type: "image" as const,
	data,
	mimeType,
});

/** 手引きの 1 行目。どの仕事のときに読むかを、開かずに分かるようにする */
const firstLine = (body: string | null) =>
	(body ?? "").trimStart().split("\n", 1)[0]?.replace(/^#+ /, "").slice(0, 100);

const toBase64 = (bytes: Uint8Array) => {
	let binary = "";
	for (let i = 0; i < bytes.length; i += 0x8000) {
		binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
	}
	return btoa(binary);
};

const READ = { readOnlyHint: true, openWorldHint: false };
const WRITE = {
	readOnlyHint: false,
	destructiveHint: false,
	openWorldHint: false,
};

const workId = z.string().describe("Work id from list_works");
const path = z
	.string()
	.describe("Path in the work, such as article.md or assets/photo.jpg");

type Content = ReturnType<typeof text> | ReturnType<typeof image>;

/** 使う人の間違いは、直し方の分かる文で返す。それ以外は中身を見せない */
async function answer(run: () => Promise<Content[] | unknown>) {
	try {
		const value = await run();
		return {
			content: Array.isArray(value) ? (value as Content[]) : [text(value)],
		};
	} catch (err) {
		const known = err instanceof StoreError || err instanceof DeckError;
		if (!known) console.error("[studio] tool failed", err);
		return {
			isError: true,
			content: [
				text(known ? err.message : "Something went wrong. Try again later."),
			],
		};
	}
}

function createServer(env: Env, userId: string) {
	const store = new Store(env, userId);
	const origin = env.PUBLIC_ORIGIN;

	const summary = (work: Work) => ({
		id: work.id,
		kind: work.kind,
		title: work.title,
		...(work.tags.length > 0 ? { tags: work.tags } : {}),
		...(work.date ? { date: work.date } : {}),
		...(work.url ? { url: work.url } : {}),
		page: `${origin}/works/${work.id}`,
	});

	/** 利用者がいま開いているもの。なければ何も足さない */
	const viewing = async (only?: string) => {
		const view = await viewingOf(env, userId).current();
		if (!view || (only && view.workId !== only)) return {};
		const { workId, state } = view;
		return {
			userIsViewing: { work_id: workId, ...(state ? { state } : {}) },
		};
	};

	const server = new McpServer(
		{
			name: "brand-studio",
			title: getCopy("en").site.name,
			version: "1.0.0",
			websiteUrl: `${origin}/`,
		},
		{ instructions: INSTRUCTIONS },
	);

	server.registerTool(
		"list_works",
		{
			title: "List works",
			description:
				"Articles and talks, drafts first and then newest first, and the files that hold the user's writing guides. Use query to search titles, tags, and text. All words must match.",
			inputSchema: z.object({
				kind: z.enum(["article", "talk"]).optional(),
				query: z.string().max(200).optional(),
				limit: z.int().min(1).max(200).default(50),
			}),
			annotations: READ,
		},
		({ kind, query, limit }) =>
			answer(async () => {
				const [works, guides, view] = await Promise.all([
					store.list({ kind, query }),
					store.guides(),
					viewing(),
				]);
				return {
					...view,
					total: works.length,
					works: works.slice(0, limit).map(summary),
					guides: {
						work_id: guides.id,
						files: await Promise.all(
							(await store.files(guides.id))
								.filter((f) => !f.asset)
								.map(async ({ path }) => ({
									path,
									about: firstLine((await store.read(guides.id, path)).body),
								})),
						),
					},
				};
			}),
	);

	server.registerTool(
		"get_work",
		{
			title: "Get a work",
			description:
				"Title, tags, cover, dates, files, and links of one work. For a talk, previewUrl plays it with the speaker notes, for the user only. sharedUrl is the link the user gave to others.",
			inputSchema: z.object({ work_id: workId }),
			annotations: READ,
		},
		({ work_id }) =>
			answer(async () => {
				const work = await store.get(work_id);
				const files = await store.files(work_id);
				const shared =
					work.kind === "talk" ? await shareOf(env, work_id) : null;
				return {
					...summary(work),
					...(await viewing(work_id)),
					cover: work.cover,
					...(work.kind === "talk"
						? { previewUrl: playUrl(env, work.preview_key) }
						: {}),
					...(shared ? { sharedUrl: shareUrl(env, shared.id) } : {}),
					files: files.map((f) => ({
						path: f.path,
						size: f.size,
						...(f.error ? { error: f.error } : {}),
					})),
				};
			}),
	);

	server.registerTool(
		"create_work",
		{
			title: "Create a work",
			description:
				"Start a new article or talk. A talk starts with a small example that already runs.",
			inputSchema: z.object({
				kind: z.enum(["article", "talk"]),
				title: z.string().trim().min(1).max(200),
			}),
			annotations: WRITE,
		},
		({ kind, title }) =>
			answer(async () => {
				const work = await createWork(store, kind, title);
				return {
					...summary(work),
					files: (await store.files(work.id)).map((f) => f.path),
				};
			}),
	);

	server.registerTool(
		"update_work",
		{
			title: "Update title, tags, and links",
			description:
				"Change the details of a work. Only the given fields change. Pass null to clear one. Set url and date once the article is public.",
			inputSchema: z.object({
				work_id: workId,
				title: z.string().trim().min(1).max(200).optional(),
				tags: z.array(z.string().trim().min(1).max(50)).max(20).optional(),
				cover: z
					.string()
					.nullable()
					.optional()
					.describe("Path of the cover image, such as assets/cover.png"),
				url: z
					.url({ protocol: /^https$/ })
					.nullable()
					.optional(),
				date: z.iso
					.date()
					.nullable()
					.optional()
					.describe("Day of publication or of the talk, YYYY-MM-DD"),
			}),
			annotations: { ...WRITE, idempotentHint: true },
		},
		({ work_id, ...patch }) =>
			answer(async () => {
				if (patch.cover) await store.read(work_id, patch.cover);
				return summary(await store.update(work_id, patch));
			}),
	);

	server.registerTool(
		"read_file",
		{
			title: "Read a file",
			description:
				"Read a text file, or look at an image. Long text is cut; read on with offset. Pass version to read an older one from list_versions.",
			inputSchema: z.object({
				work_id: workId,
				path,
				offset: z.int().min(0).default(0).describe("Character to start from"),
				version: z.int().optional(),
			}),
			annotations: READ,
		},
		({ work_id, path, offset, version }) =>
			answer(async () => {
				const file =
					version === undefined
						? await store.read(work_id, path)
						: await store.version(work_id, path, version);
				let body = file.body;
				if (file.asset) {
					const url = assetUrl(env)(file.asset);
					const type = assetType(path) ?? "";
					const object = await env.FILES.get(file.asset);
					if (!object) return `The image is missing: ${url}`;
					if (isSvg(path)) body = await object.text();
					else if (
						object.size > MAX_IMAGE ||
						!/^image\/(png|jpeg|gif|webp)$/.test(type)
					) {
						return `${type}, ${object.size} bytes: ${url}`;
					} else {
						return [
							image(toBase64(new Uint8Array(await object.arrayBuffer())), type),
							text(url),
						];
					}
				}
				const whole = body ?? "";
				const part = whole.slice(offset, offset + READ_CHARACTERS);
				const end = offset + part.length;
				return end < whole.length
					? [
							text(part),
							text(
								`[Cut at ${end} of ${whole.length} characters. Read on with offset: ${end}]`,
							),
						]
					: [text(part)];
			}),
	);

	const written = (file: {
		path: string;
		size: number;
		error: string | null;
	}) =>
		file.error
			? `Saved ${file.path}, but it has a syntax error: ${file.error}`
			: `Saved ${file.path} (${file.size} bytes).`;

	server.registerTool(
		"write_file",
		{
			title: "Write a file",
			description:
				"Create a text file or replace all of it. The old text is kept as a version. The user may have edited the file, so read it first and prefer edit_file for changes. Returns syntax errors for code.",
			inputSchema: z.object({
				work_id: workId,
				path,
				content: z.string().max(MAX_TEXT),
			}),
			annotations: { ...WRITE, idempotentHint: true },
		},
		({ work_id, path, content }) =>
			answer(async () => written(await store.write(work_id, path, content))),
	);

	server.registerTool(
		"edit_file",
		{
			title: "Edit a file",
			description:
				"Replace parts of a text file. Each old_text must appear exactly once. All edits apply in order, or none do.",
			inputSchema: z.object({
				work_id: workId,
				path,
				edits: z
					.array(
						z.object({ old_text: z.string().min(1), new_text: z.string() }),
					)
					.min(1)
					.max(50),
			}),
			annotations: WRITE,
		},
		({ work_id, path, edits }) =>
			answer(async () => {
				const file = await store.read(work_id, path);
				if (file.body === null) {
					throw new StoreError("invalid", "This file is an image.");
				}
				let body = file.body;
				for (const [i, { old_text, new_text }] of edits.entries()) {
					const found = body.split(old_text).length - 1;
					if (found !== 1) {
						throw new StoreError(
							"invalid",
							`Edit ${i + 1}: old_text appears ${found} times. Nothing was changed.`,
						);
					}
					body = body.replace(old_text, () => new_text);
				}
				return written(await store.write(work_id, path, body, file.updated_at));
			}),
	);

	server.registerTool(
		"delete_file",
		{
			title: "Delete a file",
			description: "Delete a file from a work. It is kept as a version.",
			inputSchema: z.object({ work_id: workId, path }),
			annotations: { ...WRITE, destructiveHint: true },
		},
		({ work_id, path }) =>
			answer(async () => {
				await store.removeFile(work_id, path);
				return `Deleted ${path}.`;
			}),
	);

	server.registerTool(
		"copy_files",
		{
			title: "Copy files between works",
			description:
				"Copy the files whose path starts with prefix, such as a theme or a profile scene from an earlier talk. Files with the same path are replaced.",
			inputSchema: z.object({
				from_work_id: workId,
				to_work_id: workId,
				prefix: z.string().min(1).describe("A path, or a folder like theme/"),
			}),
			annotations: WRITE,
		},
		({ from_work_id, to_work_id, prefix }) =>
			answer(async () => ({
				copied: await store.copy(from_work_id, to_work_id, prefix),
			})),
	);

	server.registerTool(
		"list_versions",
		{
			title: "List versions of a file",
			description:
				"Older versions of a file, newest first, including deleted files. savedAt is when it was replaced. Read one with read_file, and restore it with write_file.",
			inputSchema: z.object({ work_id: workId, path }),
			annotations: READ,
		},
		({ work_id, path }) =>
			answer(async () => ({
				versions: (await store.versions(work_id, path)).map((v) => ({
					version: v.id,
					savedAt: new Date(v.saved_at).toISOString(),
					characters: v.size,
				})),
			})),
	);

	server.registerTool(
		"create_upload",
		{
			title: "Upload an image",
			description:
				"Get a URL that takes one image or video (20 MB max) by HTTP PUT, for files on the computer you run on: curl -T photo.jpg '<url>'. It works once, within an hour. Shrink photos to 2560 px or less first. If you can't send files, ask the user to add the image on the work's page.",
			inputSchema: z.object({
				work_id: workId,
				path: z.string().describe("Where to put it, such as assets/photo.jpg"),
			}),
			annotations: WRITE,
		},
		({ work_id, path }) =>
			answer(async () => ({ url: await store.createUpload(work_id, path) })),
	);

	server.registerTool(
		"check_work",
		{
			title: "Check a work",
			description:
				"Article: length, and habits that can be counted, such as long sentences and stock phrases (Japanese only). Talk: runs every state in a browser and reports errors, overflow, overlaps, small text, and differences from the storyboard. Findings are hints. Use judgment.",
			inputSchema: z.object({ work_id: workId }),
			annotations: READ,
		},
		({ work_id }) =>
			answer(async () => {
				const work = await store.get(work_id);
				if (work.kind === "talk") return checkTalk(env, store, work);
				const body = (await store.read(work_id, ARTICLE)).body ?? "";
				return {
					stats: articleStats(body),
					findings: lintArticle(body, work),
				};
			}),
	);

	server.registerTool(
		"view_slides",
		{
			title: "Look at slides",
			description: `See the current draft as pictures. With no options: contact sheets of every state, numbered from 1 (from: start there instead). frames: up to ${MAX_FRAMES} states at full size. motion: one transition, frame by frame.`,
			inputSchema: z.object({
				work_id: workId,
				frames: z
					.array(z.string())
					.max(MAX_FRAMES)
					.optional()
					.describe('States as "scene/step". step starts at 0'),
				from: z
					.string()
					.optional()
					.describe('Contact sheets from this state on, as "scene/step"'),
				motion: z
					.string()
					.optional()
					.describe('The state to move into, as "scene/step"'),
			}),
			annotations: READ,
		},
		({ work_id, frames, from, motion }) =>
			answer(async () => {
				const work = await store.get(work_id);
				if (work.kind !== "talk") {
					throw new StoreError("invalid", "This work is not a talk.");
				}
				const problems = sourceProblems(await deckFiles(env, work_id));
				if (problems.length > 0) {
					throw new StoreError("invalid", problems.join("\n"));
				}
				await store.countCheck(work_id);
				return withShots(
					env,
					draftUrl(env, work.preview_key),
					async (shots) => {
						const content: Content[] = [];
						for (const frame of frames ?? []) {
							content.push(
								text(frame),
								image(await shots.shoot(frame, "jpeg"), "image/jpeg"),
							);
						}
						if (motion) {
							for (const [i, data] of (await shots.motion(motion)).entries()) {
								content.push(
									text(`${motion}, ${MOTION_TIMES[i]} ms`),
									image(data, "image/jpeg"),
								);
							}
						}
						if (content.length === 0) {
							const { sheets, next } = await shots.sheets(from);
							for (const sheet of sheets) {
								const names = sheet.frames.map((f) => `${f.number}) ${f.name}`);
								content.push(
									text(`Left to right, top to bottom: ${names.join(", ")}`),
									image(sheet.image, "image/jpeg"),
								);
							}
							if (next) {
								content.push(
									text(`There are more. Call again with from: "${next}".`),
								);
							}
						}
						return content;
					},
				);
			}),
	);

	server.registerTool(
		"get_slides_reference",
		{
			title: "How to write slides",
			description:
				"The files, components, and storyboard format of a talk. Read it before creating or editing one.",
			inputSchema: z.object({}),
			annotations: READ,
		},
		() => answer(async () => reference),
	);

	server.registerTool(
		"import_note_article",
		{
			title: "Import from note.com",
			description:
				"Bring in a public note.com article with its images. Importing the same one again updates it, for example after it was edited on note.com. Import only articles the user wrote.",
			inputSchema: z.object({
				url: z.string().describe("https://note.com/<name>/n/<id>"),
			}),
			annotations: { ...WRITE, idempotentHint: true, openWorldHint: true },
		},
		({ url }) =>
			answer(async () => {
				const { work, missing } = await importNote(store, url);
				return {
					...summary(work),
					...(missing.length > 0 ? { missingImages: missing } : {}),
				};
			}),
	);

	return server;
}

/** /mcp と、その認証の案内。トークンが使えなければ、つなぎ方を添えて 401 を返す */
export const mcpServer = (env: Env) =>
	new OAuthResourceServer<Env, { userId: string }>({
		resourceMetadata: {
			resource: mcpResourceOf(env),
			authorization_servers: [env.ID_ORIGIN],
			resource_name: getCopy("en").site.name,
		},
		validateToken:
			({ IDENTITY }) =>
			(resource, token) =>
				IDENTITY.validateToken(resource, token),
		handler: {
			async fetch(request, env, ctx) {
				const { userId } = ctx.props;
				if (!(await new Store(env, userId).plan())) {
					return Response.json({ error: "not_a_member" }, { status: 403 });
				}
				return createMcpHandler(() => createServer(env, userId), {
					onerror: (err) => console.error("[studio] mcp", err),
				}).fetch(request);
			},
		},
	});
