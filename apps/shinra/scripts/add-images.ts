/**
 * 画像を見て答える問題を足す。下書きは .drafts/<ジャンル>.<名前>.images.json に置く。
 *
 *   bun scripts/add-images.ts info 'File:名前.jpg'...  作者、ライセンス、大きさを見る
 *   bun scripts/add-images.ts search 語句              Wikimedia Commons の画像を探す
 *   bun scripts/add-images.ts check <下書き>           形、重複、出典を調べ、縮めた画像を .drafts/preview/ に置く
 *   bun scripts/add-images.ts import <下書き>          問題データに足し、画像を public/images/ に置く
 *
 * 下書きは、id を除く問題データの配列で、image には { file, alt } だけを書く。作者とライセンスは Commons から取る。
 * 使えるのは、パブリックドメインと CC0、CC BY、CC BY-SA の画像だけ。
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { basename, join } from "node:path";
import sharp from "sharp";
import { isGenreId, topicIdsOf } from "../app/lib/genres";
import {
	archiveDraft,
	DRAFT_DIR,
	IMAGE_DIR,
	readAll,
	readGenre,
	type StoredQuestion,
	writeGenre,
} from "./question-files";
import { checkSources } from "./wikipedia";

const API = "https://commons.wikimedia.org/w/api.php";
const HEADERS = { "User-Agent": "quiz-content-checker/1.0" };
const ALLOWED = /^(public domain|pd\b|cc0|cc by(-sa)? [\d.]+|no restrictions)/i;
/** 画面に出す大きさの 2 倍ほど */
const MAX_WIDTH = 800;
const MAX_HEIGHT = 640;
const CACHE = join(DRAFT_DIR, "originals");
const PREVIEW = join(DRAFT_DIR, "preview");

type ImageDraft = Omit<StoredQuestion, "id" | "image"> & {
	/** author は、Commons の作者の欄が空のときだけ書く */
	image: { file: string; alt: string; author?: string };
};

interface ImageInfo {
	url: string;
	thumburl?: string;
	width: number;
	height: number;
	extmetadata?: Record<string, { value: string } | undefined>;
}

const plain = (html: string) =>
	html
		.replace(/<style[\s\S]*?<\/style>/g, "")
		.replace(/<[^>]+>/g, " ")
		.replace(/&amp;/g, "&")
		.replace(/&quot;/g, '"')
		.replace(/&#0?39;/g, "'")
		.replace(/&nbsp;/g, " ")
		.replace(/\s+/g, " ")
		.trim();

const bare = (file: string) => file.replace(/^(File|ファイル):/i, "");

async function api(params: Record<string, string>) {
	const url = `${API}?${new URLSearchParams({ format: "json", formatversion: "2", action: "query", ...params })}`;
	for (let attempt = 0; attempt < 6; attempt++) {
		const res = await fetch(url, {
			headers: HEADERS,
			signal: AbortSignal.timeout(30_000),
		}).catch(() => undefined);
		if (res?.ok) return res.json();
		await Bun.sleep(
			(Number(res?.headers.get("retry-after")) || 2 ** attempt) * 1000,
		);
	}
	throw new Error("Wikimedia Commons から取得できませんでした");
}

async function imageInfo(files: string[]) {
	const found = new Map<string, ImageInfo>();
	const names = [...new Set(files.map(bare))];
	for (let i = 0; i < names.length; i += 50) {
		const { query } = (await api({
			prop: "imageinfo",
			iiprop: "url|size|extmetadata",
			iiurlwidth: "960",
			titles: names
				.slice(i, i + 50)
				.map((n) => `File:${n}`)
				.join("|"),
		})) as {
			query: {
				normalized?: { from: string; to: string }[];
				pages: { title: string; imageinfo?: ImageInfo[] }[];
			};
		};
		const from = new Map(
			(query.normalized ?? []).map((n) => [n.to, bare(n.from)]),
		);
		for (const p of query.pages) {
			const info = p.imageinfo?.[0];
			if (info) found.set(from.get(p.title) ?? bare(p.title), info);
		}
	}
	return found;
}

function credit(info: ImageInfo) {
	const meta = info.extmetadata ?? {};
	const license = plain(meta.LicenseShortName?.value ?? "");
	const url = meta.LicenseUrl?.value;
	return {
		author: plain(meta.Artist?.value ?? "").replace(
			/^No machine-readable author provided\. (.+?) assumed .*$/,
			"$1",
		),
		license,
		...(url && { licenseUrl: url.replace(/^http:/, "https:") }),
		usable: ALLOWED.test(license),
	};
}

/** 縮めた webp を作る。透明な所は、夜の画面でも見えるように白で塗る */
async function resize(file: string, info: ImageInfo) {
	mkdirSync(CACHE, { recursive: true });
	const key = createHash("sha1").update(file).digest("hex");
	const path = join(CACHE, `${key}.webp`);
	if (!existsSync(path)) {
		const res = await fetch(info.thumburl ?? info.url, {
			headers: HEADERS,
			signal: AbortSignal.timeout(60_000),
		});
		if (!res.ok) throw new Error(`${file}: ${res.status}`);
		await sharp(Buffer.from(await res.arrayBuffer()))
			.rotate()
			.flatten({ background: "#ffffff" })
			.resize(MAX_WIDTH, MAX_HEIGHT, {
				fit: "inside",
				withoutEnlargement: true,
			})
			.webp({ quality: 72 })
			.toFile(path);
		await Bun.sleep(500);
	}
	const { width, height } = await sharp(path).metadata();
	return { path, width, height };
}

function readDraft(name: string | undefined) {
	const path = join(DRAFT_DIR, basename(name ?? ""));
	const genre = basename(path).split(".")[0];
	if (!name || !existsSync(path) || !isGenreId(genre)) {
		console.error(`下書きがないか、ジャンルの id で始まっていません: ${path}`);
		process.exit(1);
	}
	return {
		path,
		genre,
		drafts: JSON.parse(readFileSync(path, "utf8")) as ImageDraft[],
	};
}

async function inspect(name: string | undefined) {
	const { path, genre, drafts } = readDraft(name);
	const problems: string[] = [];
	const topics: string[] = topicIdsOf(genre);
	const used = new Set(readAll().flatMap((q) => q.image?.file ?? []));
	const infos = await imageInfo(drafts.map((d) => d.image.file));
	const images = [];
	for (const [i, d] of drafts.entries()) {
		const file = bare(d.image.file);
		const report = (text: string) =>
			problems.push(`${i + 1}問目（${d.answer}）: ${text}`);
		if (!topics.includes(d.topic)) report("分野の記号が違う");
		if (
			d.distractors.length !== 3 ||
			new Set([d.answer, ...d.distractors]).size !== 4
		)
			report("選択肢が 4 つそろっていない");
		if (!d.image.alt) report("alt がない");
		if (d.image.alt?.includes(d.answer)) report("alt に答えが出ている");
		if (used.has(file)) report("画像をすでに使っている");
		used.add(file);
		const info = infos.get(file);
		if (!info) {
			report(`画像がない「${file}」`);
			images.push(undefined);
			continue;
		}
		const { usable, ...source } = credit(info);
		if (!usable) report(`使えないライセンス「${source.license}」`);
		const author = d.image.author ?? source.author;
		if (!author)
			report("作者の欄が空。Commons のページで確かめ、image の author に書く");
		if (author.length > 80)
			report(`作者の欄が長い。名前だけを image の author に書く「${author}」`);
		const resized = await resize(file, info).catch((e: Error) => {
			report(`画像を取れない（${e.message}）`);
			return undefined;
		});
		images.push(
			resized && {
				from: resized.path,
				image: {
					file,
					width: resized.width,
					height: resized.height,
					alt: d.image.alt,
					...source,
					author,
				},
			},
		);
	}
	for (const { item, problems: found } of await checkSources(drafts))
		problems.push(
			...found.map(
				(p) => `${drafts.indexOf(item) + 1}問目（${item.answer}）: ${p}`,
			),
		);
	return { path, genre, drafts, images, problems };
}

/** 目で確かめるための、番号を付けた一覧の画像（12 枚ずつ） */
async function contactSheets(
	name: string,
	images: ({ from: string } | undefined)[],
) {
	mkdirSync(PREVIEW, { recursive: true });
	const [w, h, columns, perSheet] = [320, 260, 4, 12];
	for (let s = 0; s * perSheet < images.length; s++) {
		const cells = await Promise.all(
			images.slice(s * perSheet, (s + 1) * perSheet).map(async (image, i) => {
				const left = (i % columns) * w;
				const top = Math.floor(i / columns) * h;
				const label = Buffer.from(
					`<svg width="60" height="30"><rect width="60" height="30" fill="#000"/><text x="6" y="22" font-size="20" fill="#fff" font-family="sans-serif">${s * perSheet + i + 1}</text></svg>`,
				);
				return [
					...(image
						? [
								{
									input: await sharp(image.from)
										.resize(w - 8, h - 8, {
											fit: "contain",
											background: "#ddd",
										})
										.toBuffer(),
									left,
									top,
								},
							]
						: []),
					{ input: label, left, top },
				];
			}),
		);
		const out = join(PREVIEW, `${name}-${s + 1}.png`);
		await sharp({
			create: {
				width: w * columns,
				height: h * (perSheet / columns),
				channels: 3,
				background: "#ddd",
			},
		})
			.composite(cells.flat())
			.png()
			.toFile(out);
		console.log(`一覧: ${out}`);
	}
}

const [command, ...args] = process.argv.slice(2);
if (command === "info") {
	for (const [file, info] of await imageInfo(args)) {
		const { usable, author, license } = credit(info);
		console.log(
			`${usable ? "○" : "×"}\t${license}\t${info.width}x${info.height}\t${author}\t${file}`,
		);
	}
} else if (command === "search" && args[0]) {
	const { query } = (await api({
		list: "search",
		srnamespace: "6",
		srlimit: "15",
		srsearch: `${args.join(" ")} filetype:bitmap|drawing`,
	})) as { query: { search: { title: string }[] } };
	for (const [file, info] of await imageInfo(query.search.map((r) => r.title)))
		console.log(
			`${credit(info).usable ? "○" : "×"}\t${credit(info).license}\t${info.width}x${info.height}\t${file}`,
		);
} else if (command === "check") {
	const { drafts, images, problems } = await inspect(args[0]);
	await contactSheets(basename(args[0], ".images.json"), images);
	console.log(problems.join("\n"));
	console.log(`${drafts.length} 問、指摘 ${problems.length} 件`);
	process.exit(problems.length > 0 ? 1 : 0);
} else if (command === "import") {
	const { path, genre, drafts, images, problems } = await inspect(args[0]);
	if (problems.length > 0) {
		console.error(problems.join("\n"));
		process.exit(1);
	}
	mkdirSync(IMAGE_DIR, { recursive: true });
	const questions = readGenre(genre);
	for (const [i, draft] of drafts.entries()) {
		const image = images[i];
		if (!image) continue;
		const id = `${genre}-${String(questions.length + 1).padStart(3, "0")}`;
		await Bun.write(join(IMAGE_DIR, `${id}.webp`), Bun.file(image.from));
		questions.push({ id, ...draft, image: image.image });
	}
	archiveDraft(path);
	writeGenre(genre, questions);
	console.log(`${genre}: 画像の問題を ${drafts.length} 問足した`);
} else {
	console.error("使い方は、このファイルの先頭にあります。");
	process.exit(1);
}
