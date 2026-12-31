import type { ReactNode } from "react";

/** 画面の言語。英語で画面を作り、日本語はその訳を人が直したもの。 */
export type Locale = "ja" | "en";

/** 英語の文言 `T` と同じ項目を、すべて持つ訳。`{name}` のずれは copy:check が見る。 */
export type Translation<T> = {
	readonly [K in keyof T]: T[K] extends string ? string : Translation<T[K]>;
};

/** 文言の中の `{name}` から、差し込みの名前を取り出す */
type Slot<T extends string> = T extends `${string}{${infer Name}}${infer Rest}`
	? Name | Slot<Rest>
	: never;

// 文言にある差し込みは必須、文言から消した差し込みは渡されても無視する。
// 文言を書き換えて差し込みの名前を間違えると、型検査で落ちる。
type Values<T extends string, V> = Record<Slot<T>, V> & Record<string, V>;

const SLOT = /\{(\w+)\}/;

/** `{name}` に値を差し込んだ文字列を返す。 */
export function fill<const T extends string>(
	text: T,
	values: Values<T, string | number>,
): string {
	return text.replace(new RegExp(SLOT, "g"), (slot, name: string) =>
		String(values[name] ?? slot),
	);
}

/** `{name}` にリンクなどの要素を差し込む。 */
export function Fill<const T extends string>({
	text,
	values,
}: {
	text: T;
	values: Values<T, ReactNode>;
}) {
	// 区切りの正規表現に括弧があるので、奇数番目が差し込みの名前になる
	return text
		.split(SLOT)
		.map((part, i) => (i % 2 ? <span key={part}>{values[part]}</span> : part));
}

/**
 * 言語から文言を引く関数を作る。差し込みの名前を英語の文言から型検査するので、
 * どの言語でも英語の型で返す。
 */
export function defineCopy<const T>(
	en: T,
	ja: Translation<T>,
): (locale: Locale) => T {
	return (locale) => (locale === "ja" ? (ja as T) : en);
}
