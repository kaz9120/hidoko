import type { Locale } from "app-kit/copy";
import { useSyncExternalStore } from "react";
import { type Copy, getCopy } from "~/copy";

const STORAGE_KEY = "hidoko-id:locale";

const listeners = new Set<() => void>();
let current: Locale | undefined;

function detect(): Locale {
	const saved = localStorage.getItem(STORAGE_KEY);
	if (saved === "ja" || saved === "en") return saved;
	for (const language of navigator.languages) {
		const locale = language.slice(0, 2).toLowerCase();
		if (locale === "ja" || locale === "en") return locale;
	}
	return "en";
}

/** 表示中の言語。本人が選んだもの、なければブラウザの設定に合わせる。 */
export function getLocale(): Locale {
	// ビルドで作る枠は英語にしておき、ブラウザで開いてから合わせる。
	if (typeof window === "undefined") return "en";
	current ??= detect();
	return current;
}

export function setLocale(locale: Locale): void {
	current = locale;
	localStorage.setItem(STORAGE_KEY, locale);
	for (const notify of listeners) notify();
}

export function useLocale(): Locale {
	return useSyncExternalStore(
		(notify) => {
			listeners.add(notify);
			return () => listeners.delete(notify);
		},
		getLocale,
		() => "en",
	);
}

export function useCopy(): Copy {
	return getCopy(useLocale());
}

/** コンポーネントの外で使う、いまの言語の文言。 */
export function currentCopy(): Copy {
	return getCopy(getLocale());
}
