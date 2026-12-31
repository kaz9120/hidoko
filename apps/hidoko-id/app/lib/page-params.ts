import { useSyncExternalStore } from "react";
import { useSearchParams } from "react-router";

const NONE = new URLSearchParams();
const never = () => () => {};

/**
 * URL の ? の後ろ。先に作っておいた HTML には入っていないので、引き継ぎ終わるまでは空にして、
 * リンクの行き先などが HTML のまま残らないようにする。
 */
export function usePageParams(): URLSearchParams {
	const [params] = useSearchParams();
	const hydrated = useSyncExternalStore(
		never,
		() => true,
		() => false,
	);
	return hydrated ? params : NONE;
}
