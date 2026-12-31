import type { Locale } from "app-kit/copy";
import { useSyncExternalStore } from "react";
import { type Copy, getCopy } from "~/copy";

const STORAGE_KEY = "hidoko-hokuchi:locale";

const listeners = new Set<() => void>();
let current: Locale | undefined;
let buildLocale: Locale = "en";

/** ビルドで HTML を作るときの言語。 */
export function setBuildLocale(locale: Locale): void {
	buildLocale = locale;
}

/**
 * 描く前に動かす。選んだ言語と違う HTML が届いたら、合わせ終わるまで隠しておく
 * （globals.css の data-locale-wait）。
 */
export const localeWaitScript = `try{var l=localStorage.getItem("${STORAGE_KEY}"),d=document.documentElement;if(l&&l!==d.lang)d.dataset.localeWait=""}catch(e){}`;

/** 言語を合わせ終えたので、隠していた画面を見せる。 */
export function revealLocale(): void {
	delete document.documentElement.dataset.localeWait;
}

function detect(): Locale {
	try {
		const saved = localStorage.getItem(STORAGE_KEY);
		if (saved === "ja" || saved === "en") return saved;
	} catch {
		// 保存が禁止されたブラウザでは、設定の言語に合わせる。
	}
	for (const language of navigator.languages) {
		const locale = language.slice(0, 2).toLowerCase();
		if (locale === "ja" || locale === "en") return locale;
	}
	return "en";
}

/** 表示中の言語。本人が選んだもの、なければブラウザの設定に合わせる。 */
export function getLocale(): Locale {
	if (typeof window === "undefined") return buildLocale;
	current ??= detect();
	return current;
}

export function setLocale(locale: Locale): void {
	current = locale;
	try {
		localStorage.setItem(STORAGE_KEY, locale);
	} catch {
		// 保存できなくても、開いている間は切り替える。
	}
	for (const notify of listeners) notify();
}

export function useLocale(): Locale {
	return useSyncExternalStore(
		(notify) => {
			listeners.add(notify);
			return () => listeners.delete(notify);
		},
		getLocale,
		// HTML を引き継ぐ間は、その HTML を作った言語に合わせる。
		() =>
			typeof document === "undefined"
				? buildLocale
				: document.documentElement.lang === "ja"
					? "ja"
					: "en",
	);
}

export function useCopy(): Copy {
	return getCopy(useLocale());
}

/** コンポーネントの外で使う、いまの言語の文言。 */
export function currentCopy(): Copy {
	return getCopy(getLocale());
}
