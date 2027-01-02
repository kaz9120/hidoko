// 作品とファイルの読み書き。どの関数も、持ち主の ID で絞ってから触る。

import { randomToken, sha256 } from "login";
import { assetType, isCode, isSvg, pathProblem } from "./paths";
import { type Limits, PLANS, type Plan } from "./plans";
import { compile } from "./talks/compile";
import type { Env } from "./types";

export type Kind = "article" | "talk" | "guide" | "theme";

export interface Work {
	id: string;
	kind: Kind;
	title: string;
	tags: string[];
	cover: string | null;
	url: string | null;
	date: string | null;
	preview_key: string;
	created_at: number;
	updated_at: number;
	/** スライドが使うテーマ。同じ人の作品 */
	theme_id: string | null;
	/** リンクから足したテーマの、もとの共有の ID。手を入れると null になる */
	source_id: string | null;
	/** 1 なら共有させない */
	no_sharing: number;
}

export interface FileInfo {
	path: string;
	size: number;
	asset: string | null;
	error: string | null;
	updated_at: number;
}

export interface FileRow extends FileInfo {
	body: string | null;
}

/** 使う人の間違い。文は AI と画面にそのまま返る */
export class StoreError extends Error {
	constructor(
		readonly code:
			| "not_found"
			| "invalid"
			| "conflict"
			| "in_use"
			| "too_large"
			| "over_plan",
		message: string,
	) {
		super(message);
	}
}

export const MAX_TEXT = 1_000_000;
export const MAX_ASSET = 20 * 1024 * 1024;
const MAX_FILES = 300;
const KEEP_VERSIONS = 50;
const UPLOAD_MINUTES = 60;
/** 置き換えた画像と消した画像を、戻せるように残しておく日数 */
const KEEP_ASSET_DAYS = 30;
/** 共有する版を写すのと同時に置き換えた画像も残すための余裕（ミリ秒） */
const SNAPSHOT_SLACK = 10 * 60_000;
/** 1 人が書ける文字の合計 */
const MAX_TEXT_TOTAL = 100_000_000;

const COLUMNS =
	"id, kind, title, tags, cover, url, date, preview_key, created_at, updated_at, theme_id, source_id, no_sharing";
const FILE_COLUMNS = "path, size, asset, error, updated_at";

const thisMonth = () => new Date().toISOString().slice(0, 7);

const newId = () => randomToken().replace(/[-_]/g, "").slice(0, 12);

type Row = Omit<Work, "tags"> & { tags: string };
const toWork = (row: Row): Work => ({ ...row, tags: JSON.parse(row.tags) });

/** LIKE の記号を、ただの文字として探す */
const like = (text: string) => `%${text.replace(/[\\%_]/g, "\\$&")}%`;

export class Store {
	constructor(
		private env: Env,
		readonly userId: string,
	) {}

	private get db() {
		return this.env.DB;
	}

	/** 契約しているプラン。使うことを許されていない人は null */
	async plan(): Promise<Plan | null> {
		const row = await this.db
			.prepare("SELECT plan FROM members WHERE user_id = ?")
			.bind(this.userId)
			.first<{ plan: Plan }>();
		return row?.plan ?? null;
	}

	private async limits(): Promise<Limits> {
		return PLANS[(await this.plan()) ?? "free"];
	}

	/**
	 * いま置いてある画像と動画の合計。作品の間で写したものは 1 つと数える。
	 * 前の版と、共有のために作る画像と PDF は、本人には減らせないので数えない。
	 * except は、これから置き換えるファイル。path がなければ、その作品の全部
	 */
	private async storageUsed(except?: {
		id: string;
		path: string | null;
	}): Promise<number> {
		const row = await this.db
			.prepare(
				`SELECT SUM(size) AS used FROM (
					SELECT MAX(files.size) AS size FROM files JOIN works ON works.id = files.work_id
					WHERE works.user_id = ?1 AND asset IS NOT NULL AND NOT (work_id = ?2 AND path = COALESCE(?3, path))
					GROUP BY asset)`,
			)
			.bind(this.userId, except?.id ?? "", except?.path ?? null)
			.first<{ used: number | null }>();
		return row?.used ?? 0;
	}

	async usage() {
		const [plan, storage, row] = await Promise.all([
			this.plan(),
			this.storageUsed(),
			this.db
				.prepare("SELECT count FROM checks WHERE user_id = ? AND month = ?")
				.bind(this.userId, thisMonth())
				.first<{ count: number }>(),
		]);
		return {
			plan: plan ?? "free",
			used: { storage, checks: row?.count ?? 0 },
		};
	}

	/** 画像を置く前に、容量が足りるかを確かめる。小さくする置き換えは、いっぱいでも通す */
	private async checkStorage(
		id: string,
		path: string | null,
		size: number,
	): Promise<void> {
		const { storage } = await this.limits();
		if (storage === null) return;
		const [used, others] = await Promise.all([
			this.storageUsed(),
			this.storageUsed({ id, path }),
		]);
		if (others + size <= Math.max(storage, used)) return;
		const mb = (bytes: number) => Math.ceil(bytes / 1024 / 1024);
		throw new StoreError(
			"over_plan",
			`The user's storage is full: ${mb(used)} of ${mb(storage)} MB used. Ask the user to delete images or works they no longer need.`,
		);
	}

	/** 文字は容量に数えず、ふつうは届かない上限だけを置く */
	private async checkText(adding: number): Promise<void> {
		if (adding <= 0 || (await this.limits()).storage === null) return;
		const row = await this.db
			.prepare(
				`SELECT SUM(size) AS used FROM files JOIN works ON works.id = files.work_id
				WHERE works.user_id = ? AND asset IS NULL`,
			)
			.bind(this.userId)
			.first<{ used: number | null }>();
		if ((row?.used ?? 0) + adding > MAX_TEXT_TOTAL) {
			throw new StoreError(
				"over_plan",
				"The user has too much text. Ask the user to delete works they no longer need.",
			);
		}
	}

	/** スライドを検査、撮影する前に 1 回と数える。今月の分を使い切っていれば断る */
	async countCheck(workId: string): Promise<void> {
		const { checks } = await this.limits();
		const row = await this.db
			.prepare(
				`INSERT INTO checks (user_id, month, count) VALUES (?1, ?2, 1)
				ON CONFLICT (user_id, month) DO UPDATE SET count = count + 1
				WHERE ?3 IS NULL OR count < ?3 RETURNING count`,
			)
			.bind(this.userId, thisMonth(), checks)
			.first();
		if (row) {
			await this.db
				.prepare("UPDATE works SET checks = checks + 1 WHERE id = ?")
				.bind(workId)
				.run();
			return;
		}
		throw new StoreError(
			"over_plan",
			`The user has used all ${checks} slide checks for this month. The user can still look at the slides on the work's page.`,
		);
	}

	/** テーマは記事やスライドと混ぜず、kind で頼まれたときだけ返す */
	async list(filter: { kind?: Kind; query?: string } = {}): Promise<Work[]> {
		const where = ["user_id = ?", "kind != 'guide'"];
		if (!filter.kind) where.push("kind != 'theme'");
		const args: string[] = [this.userId];
		if (filter.kind) {
			where.push("kind = ?");
			args.push(filter.kind);
		}
		for (const word of filter.query?.split(/\s+/).filter(Boolean) ?? []) {
			// note の原本（source.json）は HTML なので、探す先に入れない
			where.push(`(title LIKE ? ESCAPE '\\' OR tags LIKE ? ESCAPE '\\' OR EXISTS (
				SELECT 1 FROM files WHERE work_id = works.id AND path LIKE '%.md' AND body LIKE ? ESCAPE '\\'))`);
			args.push(like(word), like(word), like(word));
		}
		const { results } = await this.db
			.prepare(
				`SELECT ${COLUMNS} FROM works WHERE ${where.join(" AND ")}
				ORDER BY date IS NOT NULL, date DESC, updated_at DESC`,
			)
			.bind(...args)
			.all<Row>();
		return results.map(toWork);
	}

	async get(id: string): Promise<Work> {
		const row = await this.db
			.prepare(`SELECT ${COLUMNS} FROM works WHERE id = ? AND user_id = ?`)
			.bind(id, this.userId)
			.first<Row>();
		if (!row) throw new StoreError("not_found", `No work with id "${id}".`);
		return toWork(row);
	}

	/** 手引きの置き場。なければ作る */
	async guides(): Promise<Work> {
		const find = () =>
			this.db
				.prepare(
					`SELECT ${COLUMNS} FROM works WHERE user_id = ? AND kind = 'guide'`,
				)
				.bind(this.userId)
				.first<Row>();
		let row = await find();
		if (!row) {
			await this.insert("guide", "Guides");
			row = await find();
		}
		return toWork(row as Row);
	}

	private async insert(kind: Kind, title: string): Promise<string> {
		const id = newId();
		const now = Date.now();
		await this.db
			.prepare(
				`INSERT OR IGNORE INTO works (id, user_id, kind, title, preview_key, created_at, updated_at)
				VALUES (?, ?, ?, ?, ?, ?, ?)`,
			)
			.bind(id, this.userId, kind, title, randomToken(), now, now)
			.run();
		return id;
	}

	async create(
		kind: "article" | "talk" | "theme",
		title: string,
	): Promise<Work> {
		return this.get(await this.insert(kind, title));
	}

	/** まだ 1 つもテーマがなければ作る。同時に頼まれても 1 つだけにする。作らなければ null */
	async createFirstTheme(title: string): Promise<Work | null> {
		const now = Date.now();
		const row = await this.db
			.prepare(
				`INSERT INTO works (id, user_id, kind, title, preview_key, created_at, updated_at)
				SELECT ?1, ?2, 'theme', ?3, ?4, ?5, ?5
				WHERE NOT EXISTS (SELECT 1 FROM works WHERE user_id = ?2 AND kind = 'theme') RETURNING id`,
			)
			.bind(newId(), this.userId, title, randomToken(), now)
			.first<{ id: string }>();
		return row && this.get(row.id);
	}

	/** 最後に作ったスライドのテーマ */
	async lastThemeId(): Promise<string | null> {
		const row = await this.db
			.prepare(
				"SELECT theme_id FROM works WHERE user_id = ? AND theme_id IS NOT NULL ORDER BY created_at DESC LIMIT 1",
			)
			.bind(this.userId)
			.first<{ theme_id: string }>();
		return row?.theme_id ?? null;
	}

	/** ファイルを最後に書き換えたか消した時刻。題などの変更は数えない */
	async filesChangedAt(id: string): Promise<number> {
		const row = await this.db
			.prepare(
				`SELECT MAX(at) AS at FROM (SELECT updated_at AS at FROM files WHERE work_id = ?1
				UNION ALL SELECT saved_at FROM versions WHERE work_id = ?1)`,
			)
			.bind(id)
			.first<{ at: number | null }>();
		return row?.at ?? 0;
	}

	/** このテーマを使っているスライドの題 */
	async usersOfTheme(id: string): Promise<string[]> {
		const { results } = await this.db
			.prepare(
				"SELECT title FROM works WHERE user_id = ? AND theme_id = ? ORDER BY updated_at DESC",
			)
			.bind(this.userId, id)
			.all<{ title: string }>();
		return results.map((r) => r.title);
	}

	/**
	 * ほかの人のテーマを、共有の中身のまま写す。前に写していれば、いまの中身に置き換える。
	 * もとの持ち主がテーマを直しても消しても、写したものは変わらない。paths は from の版で
	 * 調べたものなので、そのあとに直されるか、共有を止められていたら断る
	 */
	async adopt(
		from: Pick<Work, "id" | "title" | "updated_at">,
		sourceId: string,
		paths: string[],
	): Promise<Work> {
		const list = JSON.stringify(paths);
		const find = () =>
			this.db
				.prepare("SELECT id FROM works WHERE user_id = ? AND source_id = ?")
				.bind(this.userId, sourceId)
				.first<{ id: string }>();
		const before = (await find())?.id ?? "";
		const size = await this.db
			.prepare(
				`SELECT SUM(CASE WHEN asset IS NULL THEN size END) AS text, SUM(CASE WHEN asset NOT IN (
					SELECT asset FROM files JOIN works ON works.id = files.work_id
					WHERE user_id = ?3 AND work_id != ?4 AND asset IS NOT NULL
				) THEN size END) AS images FROM files WHERE work_id = ?1 AND path IN (SELECT value FROM json_each(?2))`,
			)
			.bind(from.id, list, this.userId, before)
			.first<{ text: number | null; images: number | null }>();
		await this.checkText(size?.text ?? 0);
		if (size?.images) await this.checkStorage(before, null, size.images);

		const now = Date.now();
		// 途中で落ちて空のテーマが残らないように、作るところから 1 つにまとめる。どの文も写した
		// ものをその場で探すので、先に手を入れられて自分のものになっていれば、新しく写す
		const UNCHANGED = `EXISTS (SELECT 1 FROM works AS source JOIN shares ON work_id = source.id
			WHERE shares.id = ?2 AND active = 1 AND source.id = ?3 AND source.updated_at = ?4)`;
		const MINE = `(SELECT id FROM works WHERE user_id = ?1 AND source_id = ?2 AND ${UNCHANGED})`;
		const mine = (sql: string, ...more: (string | number)[]) =>
			this.db
				.prepare(sql)
				.bind(this.userId, sourceId, from.id, from.updated_at, ...more);
		const done = await this.db.batch([
			mine(
				`INSERT OR IGNORE INTO works (id, user_id, kind, title, preview_key, created_at, updated_at, source_id)
				SELECT ?5, ?1, 'theme', ?6, ?7, ?8, ?8, ?2 WHERE ${UNCHANGED}`,
				newId(),
				from.title,
				randomToken(),
				now,
			),
			mine(
				`INSERT INTO versions (work_id, path, body, asset, saved_at)
				SELECT work_id, path, body, asset, ?5 FROM files WHERE work_id = ${MINE}`,
				now,
			),
			mine(
				`DELETE FROM versions WHERE work_id = ${MINE} AND asset IS NULL AND id NOT IN (
					SELECT id FROM (SELECT id, ROW_NUMBER() OVER (PARTITION BY path ORDER BY id DESC) AS n
						FROM versions WHERE work_id = ${MINE}) WHERE n <= ${KEEP_VERSIONS})`,
			),
			mine(`DELETE FROM files WHERE work_id = ${MINE}`),
			mine(
				`INSERT INTO files (work_id, path, body, asset, js, error, size, updated_at)
				SELECT ${MINE}, path, body, asset, js, error, size, ?5 FROM files
				WHERE work_id = ?3 AND path IN (SELECT value FROM json_each(?6)) AND ${UNCHANGED}`,
				now,
				list,
			),
			mine(`UPDATE works SET updated_at = ?5 WHERE id = ${MINE}`, now),
		]);
		if (done.at(-1)?.meta.changes === 0) {
			throw new StoreError("conflict", "The owner is changing this theme.");
		}
		const { id } = (await find()) ?? { id: "" };
		await this.changed(id);
		return this.get(id);
	}

	/**
	 * もとの中身が、写したときから変わったテーマ。もとの題や、写していないメモの
	 * 書き換えでは知らせないように、写したファイルどうしを比べる
	 */
	async outdatedThemes(): Promise<Set<string>> {
		const { results } = await this.db
			.prepare(
				`SELECT mine.id FROM works AS mine
				JOIN shares ON shares.id = mine.source_id AND active = 1
				WHERE mine.user_id = ? AND EXISTS (
					SELECT 1 FROM files WHERE work_id = mine.id AND NOT EXISTS (
						SELECT 1 FROM files AS source WHERE source.work_id = shares.work_id
							AND source.path = files.path AND source.body IS files.body AND source.asset IS files.asset))`,
			)
			.bind(this.userId)
			.all<{ id: string }>();
		return new Set(results.map((r) => r.id));
	}

	async update(
		id: string,
		patch: Partial<
			Pick<
				Work,
				"title" | "tags" | "cover" | "url" | "date" | "theme_id" | "no_sharing"
			>
		>,
	): Promise<Work> {
		const work = await this.get(id);
		if (patch.theme_id !== undefined) {
			const theme = patch.theme_id && (await this.get(patch.theme_id));
			if (work.kind !== "talk" || !theme || theme.kind !== "theme") {
				throw new StoreError("invalid", "Set a theme of the user on a talk.");
			}
		}
		// 渡されたものだけを書く。全部を書き戻すと、同時に変えられた別の項目を前に戻してしまう
		const columns = Object.entries(patch).filter(([, v]) => v !== undefined);
		const done = await this.db
			.prepare(
				`UPDATE works SET ${[...columns.map(([name]) => `${name} = ?`), "updated_at = ?"].join(", ")}
				WHERE id = ? AND (? IS NULL OR EXISTS (SELECT 1 FROM works WHERE id = ?)) RETURNING id`,
			)
			.bind(
				...columns.map(([name, v]) =>
					name === "tags" ? JSON.stringify(v) : v,
				),
				Date.now(),
				id,
				patch.theme_id ?? null,
				patch.theme_id ?? null,
			)
			.first();
		if (!done) throw new StoreError("not_found", "The theme was deleted.");
		await this.changed(id, false);
		return this.get(id);
	}

	/** 作品と、ほかの作品から使われていない画像を消す。元には戻せない */
	async remove(id: string): Promise<void> {
		await this.get(id);
		const { results } = await this.db
			.prepare(
				`SELECT asset FROM files WHERE work_id = ?1 AND asset IS NOT NULL
				UNION SELECT asset FROM versions WHERE work_id = ?1 AND asset IS NOT NULL`,
			)
			.bind(id)
			.all<{ asset: string }>();
		// 使われているテーマは消さない。同時にスライドへ付けられても、どちらかが断られる
		const [removed] = await this.db.batch([
			this.db
				.prepare(
					"DELETE FROM works WHERE id = ?1 AND NOT EXISTS (SELECT 1 FROM works WHERE theme_id = ?1)",
				)
				.bind(id),
			...["files", "versions", "shares", "releases", "uploads"].map((table) =>
				this.db
					.prepare(
						`DELETE FROM ${table} WHERE work_id = ?1 AND NOT EXISTS (SELECT 1 FROM works WHERE id = ?1)`,
					)
					.bind(id),
			),
		]);
		if (removed?.meta.changes === 0) {
			throw new StoreError("in_use", (await this.usersOfTheme(id)).join("\n"));
		}
		// ほかの作品が使っているかは、消したあとに見る。その前に写されていれば残る
		const unused = await this.db
			.prepare(
				`SELECT value AS asset FROM json_each(?)
				EXCEPT SELECT asset FROM files WHERE asset IS NOT NULL
				EXCEPT SELECT asset FROM versions WHERE asset IS NOT NULL`,
			)
			.bind(JSON.stringify(results.map((r) => r.asset)))
			.all<{ asset: string }>();
		await deleteKeys(
			this.env.FILES,
			unused.results.map((r) => r.asset),
		);
		for (const root of ["s", "r"]) {
			await deletePrefix(this.env.FILES, `${root}/${id}/`);
		}
	}

	// ファイル

	async files(id: string): Promise<FileInfo[]> {
		await this.get(id);
		const { results } = await this.db
			.prepare(
				`SELECT ${FILE_COLUMNS} FROM files WHERE work_id = ? ORDER BY path`,
			)
			.bind(id)
			.all<FileInfo>();
		return results;
	}

	async find(id: string, path: string): Promise<FileRow | null> {
		await this.get(id);
		return this.db
			.prepare(
				`SELECT ${FILE_COLUMNS}, body FROM files WHERE work_id = ? AND path = ?`,
			)
			.bind(id, path)
			.first<FileRow>();
	}

	async read(id: string, path: string): Promise<FileRow> {
		const file = await this.find(id, path);
		if (!file) throw new StoreError("not_found", `No file at "${path}".`);
		return file;
	}

	/**
	 * 文字のファイルを書く。前の中身は版として残す。
	 * base を渡すと、そのあとに誰かが書き換えていたときは書かずに断る
	 */
	async write(
		id: string,
		path: string,
		body: string,
		base?: number,
	): Promise<FileInfo> {
		if (body.length > MAX_TEXT) {
			throw new StoreError("too_large", "The file is too large (1 MB max).");
		}
		if (isSvg(path)) {
			return this.putAsset(id, path, new TextEncoder().encode(body));
		}
		if (assetType(path)) {
			throw new StoreError(
				"invalid",
				"Images can't be written as text. Use create_upload.",
			);
		}
		const { js, error } = isCode(path)
			? compile(path, body)
			: { js: null, error: null };
		return this.save(id, path, { body, asset: null, js, error }, base);
	}

	async putAsset(
		id: string,
		path: string,
		bytes: Uint8Array,
	): Promise<FileInfo> {
		const type = assetType(path);
		if (!type) throw new StoreError("invalid", "This is not an image path.");
		if (bytes.byteLength > MAX_ASSET) {
			throw new StoreError("too_large", "The file is too large (20 MB max).");
		}
		if (bytes.byteLength === 0) {
			throw new StoreError("invalid", "The file is empty.");
		}
		await this.checkStorage(id, path, bytes.byteLength);
		const asset = `a/${randomToken()}`;
		await this.env.FILES.put(asset, bytes, {
			httpMetadata: { contentType: type },
		});
		return this.save(id, path, {
			body: null,
			asset,
			js: null,
			error: null,
			size: bytes.byteLength,
		});
	}

	private async save(
		id: string,
		path: string,
		file: {
			body: string | null;
			asset: string | null;
			js: string | null;
			error: string | null;
			size?: number;
		},
		base?: number,
	): Promise<FileInfo> {
		const problem = pathProblem(path);
		if (problem) throw new StoreError("invalid", problem);
		const old = await this.find(id, path);
		if (base !== undefined && (old?.updated_at ?? 0) !== base) {
			throw new StoreError(
				"conflict",
				"The file was changed after it was read.",
			);
		}
		if (old && old.body === file.body && old.asset === file.asset) return old;
		if (!old) await this.checkRoom(id, 1);
		const size = file.size ?? new TextEncoder().encode(file.body ?? "").length;
		// 画像は、R2 に置く前に確かめてある
		if (!file.asset) await this.checkText(size - (old?.size ?? 0));
		// 同じミリ秒に続けて書いても、base で見分けられるようにする
		const now = Math.max(Date.now(), (old?.updated_at ?? 0) + 1);
		await this.db.batch([
			...this.keepVersion(id, path, now),
			this.db
				.prepare(
					`INSERT INTO files (work_id, path, body, asset, js, error, size, updated_at)
					VALUES (?, ?, ?, ?, ?, ?, ?, ?)
					ON CONFLICT (work_id, path) DO UPDATE SET body = excluded.body, asset = excluded.asset,
						js = excluded.js, error = excluded.error, size = excluded.size, updated_at = excluded.updated_at`,
				)
				.bind(id, path, file.body, file.asset, file.js, file.error, size, now),
			this.touch(id, now),
		]);
		await this.changed(id);
		return {
			path,
			size,
			asset: file.asset,
			error: file.error,
			updated_at: now,
		};
	}

	/**
	 * 共有中なら、リンクの画像、全文、PDF を作り直させる。files は、中身が変わったか。
	 * テーマの中身なら、それを使っているスライドの分も作り直す。頼めなくても、保存は済んでいる
	 */
	private async changed(id: string, files = true) {
		try {
			const { results } = await this.db
				.prepare(
					`SELECT work_id FROM shares JOIN works ON works.id = work_id
					WHERE active = 1 AND (works.id = ?1 OR (?2 AND theme_id = ?1))`,
				)
				.bind(id, files ? 1 : 0)
				.all<{ work_id: string }>();
			const { RELEASE_FILES } = this.env;
			for (const { work_id } of results) {
				await RELEASE_FILES.get(RELEASE_FILES.idFromName(work_id)).edited(
					work_id,
				);
			}
		} catch (err) {
			console.error("[studio] couldn't refresh the share", err);
		}
	}

	/** 中身を書き換えたとき。リンクから足したテーマは、ここから自分のものになる */
	private touch(id: string, now: number) {
		return this.db
			.prepare("UPDATE works SET updated_at = ?, source_id = NULL WHERE id = ?")
			.bind(now, id);
	}

	/** いまの中身を版に写し、古すぎる版を捨てる。画像の版は、実物と一緒に removeOldAssets が捨てる */
	private keepVersion(id: string, path: string, now: number) {
		return [
			this.db
				.prepare(
					`INSERT INTO versions (work_id, path, body, asset, saved_at)
					SELECT work_id, path, body, asset, ? FROM files WHERE work_id = ? AND path = ?`,
				)
				.bind(now, id, path),
			this.db
				.prepare(
					`DELETE FROM versions WHERE work_id = ?1 AND path = ?2 AND asset IS NULL AND id NOT IN (
						SELECT id FROM versions WHERE work_id = ?1 AND path = ?2 ORDER BY id DESC LIMIT ${KEEP_VERSIONS})`,
				)
				.bind(id, path),
		];
	}

	private async checkRoom(id: string, adding: number) {
		const row = await this.db
			.prepare("SELECT COUNT(*) AS n FROM files WHERE work_id = ?")
			.bind(id)
			.first<{ n: number }>();
		if ((row?.n ?? 0) + adding > MAX_FILES) {
			throw new StoreError(
				"too_large",
				`A work can have up to ${MAX_FILES} files.`,
			);
		}
	}

	async removeFile(id: string, path: string): Promise<void> {
		await this.read(id, path);
		const now = Date.now();
		await this.db.batch([
			...this.keepVersion(id, path, now),
			this.db
				.prepare("DELETE FROM files WHERE work_id = ? AND path = ?")
				.bind(id, path),
			this.touch(id, now),
		]);
		await this.changed(id);
	}

	/** ほかの作品のファイルを写す。同じ名前のファイルは上書きし、前の中身を版に残す */
	async copy(from: string, to: string, prefix: string): Promise<string[]> {
		await this.get(to);
		const files = (await this.files(from)).filter(
			(f) => f.path === prefix || f.path.startsWith(prefix),
		);
		if (files.length === 0) {
			throw new StoreError("not_found", `No files start with "${prefix}".`);
		}
		await this.checkRoom(to, files.length);
		// 画像は元と同じものを指すので、増えるのは文字の分だけ
		const added = files.reduce((n, f) => n + (f.asset ? 0 : f.size), 0);
		await this.checkText(added);
		const now = Date.now();
		await this.db.batch([
			...files.flatMap(({ path }) => [
				...this.keepVersion(to, path, now),
				this.db
					.prepare(
						`INSERT OR REPLACE INTO files (work_id, path, body, asset, js, error, size, updated_at)
						SELECT ?, path, body, asset, js, error, size, ? FROM files WHERE work_id = ? AND path = ?`,
					)
					.bind(to, now, from, path),
			]),
			this.touch(to, now),
		]);
		await this.changed(to);
		return files.map((f) => f.path);
	}

	async versions(
		id: string,
		path: string,
	): Promise<{ id: number; saved_at: number; size: number }[]> {
		await this.get(id);
		const { results } = await this.db
			.prepare(
				`SELECT id, saved_at, COALESCE(LENGTH(body), 0) AS size FROM versions
				WHERE work_id = ? AND path = ? ORDER BY id DESC`,
			)
			.bind(id, path)
			.all<{ id: number; saved_at: number; size: number }>();
		return results;
	}

	async version(
		id: string,
		path: string,
		version: number,
	): Promise<{ body: string | null; asset: string | null }> {
		await this.get(id);
		const row = await this.db
			.prepare(
				"SELECT body, asset FROM versions WHERE id = ? AND work_id = ? AND path = ?",
			)
			.bind(version, id, path)
			.first<{ body: string | null; asset: string | null }>();
		if (!row) throw new StoreError("not_found", `No version ${version}.`);
		return row;
	}

	/** 画像を 1 回だけ送れる URL */
	async createUpload(id: string, path: string): Promise<string> {
		await this.get(id);
		const problem = pathProblem(path);
		if (problem) throw new StoreError("invalid", problem);
		if (!assetType(path)) {
			throw new StoreError(
				"invalid",
				"Uploads are for images and video. Use write_file for text.",
			);
		}
		// いっぱいなら、送る前に伝える。置き換えは、小さくなるかもしれないので通す
		if (!(await this.find(id, path))) await this.checkStorage(id, path, 1);
		const token = randomToken();
		await this.db
			.prepare(
				"INSERT INTO uploads (token_hash, work_id, path, expires_at) VALUES (?, ?, ?, ?)",
			)
			.bind(await sha256(token), id, path, Date.now() + UPLOAD_MINUTES * 60_000)
			.run();
		return `${this.env.PUBLIC_ORIGIN}/upload/${token}`;
	}
}

/** 送られてきた画像を、URL を作った人の作品に置く。使えない URL なら null */
export async function receiveUpload(
	env: Env,
	token: string,
	read: () => Promise<Uint8Array>,
): Promise<FileInfo | null> {
	const row = await env.DB.prepare(
		`DELETE FROM uploads WHERE token_hash = ? AND expires_at > ?
		RETURNING path, work_id, (SELECT user_id FROM works WHERE id = work_id) AS user_id`,
	)
		.bind(await sha256(token), Date.now())
		.first<{ path: string; work_id: string; user_id: string | null }>();
	if (!row?.user_id) return null;
	return new Store(env, row.user_id).putAsset(
		row.work_id,
		row.path,
		await read(),
	);
}

/** 期限の切れた URL と、アカウントを消した人の作品を片づける */
export async function cleanUp(env: Env): Promise<void> {
	await env.DB.prepare("DELETE FROM uploads WHERE expires_at < ?")
		.bind(Date.now())
		.run();
	const { results } = await env.DB.prepare(
		"SELECT user_id FROM works UNION SELECT user_id FROM members",
	).all<{ user_id: string }>();
	for (const { user_id } of results) {
		if (await env.IDENTITY.userExists(user_id)) continue;
		const store = new Store(env, user_id);
		const works = await env.DB.prepare(
			// 使われているテーマは消せないので、スライドのあとに回す
			"SELECT id FROM works WHERE user_id = ? ORDER BY kind = 'theme'",
		)
			.bind(user_id)
			.all<{ id: string }>();
		for (const { id } of works.results) await store.remove(id);
		for (const table of ["members", "checks"]) {
			await env.DB.prepare(`DELETE FROM ${table} WHERE user_id = ?`)
				.bind(user_id)
				.run();
		}
	}
	await removeOldAssets(env);
}

/**
 * 置き換えた画像と消した画像のうち、日数のたったものを消す。上限のない人の分は残す。
 * 共有と公開のために写した版は、写した時点の画像を読み続けるので、それも残す。
 * 途中で落ちても次の週にやり直せるように、R2 から消してから、版を消す
 */
async function removeOldAssets(env: Env): Promise<void> {
	const { results } = await env.DB.prepare(
		`SELECT id, asset FROM versions WHERE asset IS NOT NULL AND saved_at < ?
			AND work_id IN (SELECT works.id FROM works JOIN members USING (user_id) WHERE plan != 'unlimited')
			AND NOT EXISTS (SELECT 1 FROM (
				SELECT work_id, snapshot_at FROM shares UNION ALL SELECT work_id, snapshot_at FROM releases
				UNION ALL SELECT theme_id, snapshot_at FROM shares JOIN works ON works.id = work_id) live
				WHERE live.work_id = versions.work_id AND snapshot_at - ${SNAPSHOT_SLACK} <= saved_at)
		LIMIT 5000`,
	)
		.bind(Date.now() - KEEP_ASSET_DAYS * 24 * 60 * 60_000)
		.all<{ id: number; asset: string }>();
	if (results.length === 0) return;
	const ids = JSON.stringify(results.map((r) => r.id));
	// 写した先の作品や、新しい版でまだ使っているものは残す
	const unused = await env.DB.prepare(
		`SELECT value AS asset FROM json_each(?1)
		EXCEPT SELECT asset FROM files WHERE asset IS NOT NULL
		EXCEPT SELECT asset FROM versions WHERE asset IS NOT NULL
			AND id NOT IN (SELECT value FROM json_each(?2))`,
	)
		.bind(JSON.stringify(results.map((r) => r.asset)), ids)
		.all<{ asset: string }>();
	await deleteKeys(
		env.FILES,
		unused.results.map((r) => r.asset),
	);
	await env.DB.prepare(
		"DELETE FROM versions WHERE id IN (SELECT value FROM json_each(?))",
	)
		.bind(ids)
		.run();
}

async function deleteKeys(bucket: R2Bucket, keys: string[]) {
	// R2 は 1 回に 1,000 個まで
	for (let i = 0; i < keys.length; i += 1000) {
		await bucket.delete(keys.slice(i, i + 1000));
	}
}

export async function deletePrefix(bucket: R2Bucket, prefix: string) {
	let cursor: string | undefined;
	do {
		const page = await bucket.list({ prefix, cursor });
		await deleteKeys(
			bucket,
			page.objects.map((o) => o.key),
		);
		cursor = page.truncated ? page.cursor : undefined;
	} while (cursor);
}
