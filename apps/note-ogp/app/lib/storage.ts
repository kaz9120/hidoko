import { getCopy } from "~/copy";
import type { Fields, KumiId, Milestone, Mode } from "./og-templates";
import {
	KUMI_IDS as KUMI_ID_VALUES,
	MILESTONES as MILESTONE_VALUES,
	MODES as MODE_VALUES,
} from "./og-templates";

// localStorage は 5MB が一般的な上限。dataURL がそれを超えると quota error で
// 全フィールドの保存に失敗するので、画像のサイズが大きすぎる場合は保存対象から外す。
const MAX_IMAGE_BYTES = 1_500_000;

// v10 で shape が大きく変わったため、保存キーも :v4 に切る。
const STORAGE_KEY = "hidoko-note-ogp:v4";

// 旧キー。:v4 が無いときだけ読み、テキストとプロフィールを引き継ぐ。消さずに
// 放置するのは、古い版に戻したときに手入力が失われないようにするため。
const LEGACY_STORAGE_KEY = "hidoko-note-ogp:v3";

/** はじめて開いたときに入れておく見本の文字。言語ごとに違う */
type Sample = { title: string; brand: string };

const SAMPLES: Sample[] = [getCopy("ja").sample, getCopy("en").sample];

export const defaultsOf = ({ title, brand }: Sample): Fields => ({
	title,
	issue: "013",
	date: "2026.5.16",
	brand,
	showMark: true,
	image: null,
	// 写真の静かな面を自分で探す h1 を既定にする。どれを選べばいいか分からない
	// ときの答えが「自動で置く」なら、それは最初から選ばれているべき。
	kumi: "h1",
	mode: "normal",
	milestone: "watermark",
	scrim: false,
});

/** 見本の文字に手を付けていなければ、表示中の言語の見本に入れ替える */
export function withSample(state: Fields, sample: Sample): Fields {
	const untouched = SAMPLES.some(
		({ title, brand }) => title === state.title && brand === state.brand,
	);
	return untouched
		? { ...state, title: sample.title, brand: sample.brand }
		: state;
}

// types.ts の const 配列を runtime validator に流用する。値を増やしたら
// types.ts 1 箇所だけ更新すれば、Set もこれを通して自動で拡張される。
const KUMI_IDS = new Set<KumiId>(KUMI_ID_VALUES);
const MILESTONES = new Set<Milestone>(MILESTONE_VALUES);
const MODES = new Set<Mode>(MODE_VALUES);

function pickEnum<T extends string>(
	value: unknown,
	allowed: Set<T>,
	fallback: T,
): T {
	return typeof value === "string" && allowed.has(value as T)
		? (value as T)
		: fallback;
}

function pickString(value: unknown, fallback: string): string {
	return typeof value === "string" ? value : fallback;
}

function pickBool(value: unknown, fallback: boolean): boolean {
	return typeof value === "boolean" ? value : fallback;
}

function pickImage(value: unknown): string | null {
	if (typeof value !== "string") return null;
	if (!value.startsWith("data:image/")) return null;
	return value;
}

/** 保存済み JSON をオブジェクトとして読む。未保存・壊れた JSON はすべて null */
function readRaw(key: string): Record<string, unknown> | null {
	try {
		const raw = window.localStorage.getItem(key);
		if (!raw) return null;
		const parsed: unknown = JSON.parse(raw);
		if (typeof parsed !== "object" || parsed === null) return null;
		return parsed as Record<string, unknown>;
	} catch {
		// JSON 破損・storage 無効。どちらも「保存されていない」に倒す
		return null;
	}
}

/** v3 と v10 で意味が変わらないフィールド（テキストとプロフィール） */
function pickCarriedOver(stored: Record<string, unknown>, defaults: Fields) {
	return {
		title: pickString(stored.title, defaults.title),
		issue: pickString(stored.issue, defaults.issue),
		date: pickString(stored.date, defaults.date),
		brand: pickString(stored.brand, defaults.brand),
		showMark: pickBool(stored.showMark, defaults.showMark),
		image: pickImage(stored.image),
	};
}

function parseFields(
	stored: Record<string, unknown>,
	defaults: Fields,
): Fields {
	return {
		...pickCarriedOver(stored, defaults),
		kumi: pickEnum(stored.kumi, KUMI_IDS, defaults.kumi),
		mode: pickEnum(stored.mode, MODES, defaults.mode),
		milestone: pickEnum(stored.milestone, MILESTONES, defaults.milestone),
		scrim: pickBool(stored.scrim, defaults.scrim),
	};
}

/**
 * v3 の state を v10 へ移す。引き継ぐのはテキストとプロフィールだけで、
 * 意匠（titleSlot / numberTreatment / numberOpts / 方向つき scrim）は v10 に
 * 対応する値が無いので 初期値 の組みで立ち上げる。
 */
function migrateFromLegacy(
	stored: Record<string, unknown>,
	defaults: Fields,
): Fields {
	return {
		...defaults,
		...pickCarriedOver(stored, defaults),
	};
}

/**
 * 復元できる state があるかを確認する。useNoteOgpState 初期化時に「これは初回
 * 起動か？」を判定するために使う（初期値 の date を当月に差し替えるかどうかの
 * 分岐に効く）。移行対象の v3 も「保存済み」として数える。
 *
 * 判定は loadState() と同じ readRaw を通す。キーが存在するだけで真にすると、
 * 壊れた文字列しか残っていない環境が「保存済み」に倒れ、loadState() は
 * 初期値 を返すのに初回起動の処理（号数の採番と当月の日付）だけが永久に
 * 飛ばされる。
 */
export function hasStoredState(): boolean {
	if (typeof window === "undefined") return false;
	return readRaw(STORAGE_KEY) !== null || readRaw(LEGACY_STORAGE_KEY) !== null;
}

export function loadState(sample: Sample): Fields {
	const defaults = defaultsOf(sample);
	if (typeof window === "undefined") return defaults;

	const current = readRaw(STORAGE_KEY);
	if (current) return withSample(parseFields(current, defaults), sample);

	const legacy = readRaw(LEGACY_STORAGE_KEY);
	if (!legacy) return defaults;

	// 次回からは v4 だけを見れば済むように、移行結果をその場で保存する
	const migrated = migrateFromLegacy(legacy, defaults);
	saveState(migrated);
	return migrated;
}

export function saveState(state: Fields): void {
	if (typeof window === "undefined") return;
	try {
		const persisted: Fields = {
			...state,
			image:
				state.image && state.image.length > MAX_IMAGE_BYTES
					? null
					: state.image,
		};
		window.localStorage.setItem(STORAGE_KEY, JSON.stringify(persisted));
	} catch {
		// quota error 等は黙って捨てる。次回ロード時には 初期値 が出るだけ
	}
}
