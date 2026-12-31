import { useSyncExternalStore } from "react";

let loads = 0;

function subscribe(notify: () => void) {
	const onLoad = () => {
		loads += 1;
		notify();
	};
	document.fonts?.addEventListener("loadingdone", onLoad);
	return () => document.fonts?.removeEventListener("loadingdone", onLoad);
}

/**
 * Web フォント（Newsreader、Shippori Mincho など）を読み終えるたびに変わる番号。
 * 書体は文字ごとに分けて届くので、AutoFitTitle は、代わりの書体で測った大きさのままに
 * ならないよう、これを依存配列に挟んで測り直す。
 */
export function useFontLoads(): number {
	return useSyncExternalStore(
		subscribe,
		() => loads,
		() => 0,
	);
}
