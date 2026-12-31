import type { Locale } from "app-kit/copy";
import { localeOf, localePath } from "app-kit/locale";
import { useCallback } from "react";
import { useLocation } from "react-router";
import { type Copy, getCopy } from "~/copy";

/** 表示中の言語。URL で決まる */
export const useLocale = (): Locale => localeOf(useLocation().pathname);

export const useCopy = (): Copy => getCopy(useLocale());

/** アプリの中のパスを、表示中の言語のパスにする関数を返す */
export function useLocalePath() {
	const locale = useLocale();
	return useCallback((path: string) => localePath(locale, path), [locale]);
}
