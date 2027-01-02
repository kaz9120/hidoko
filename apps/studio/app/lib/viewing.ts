import { useEffect, useRef } from "react";
import { call } from "~/lib/api";

/** 開いたままだと知らせる間隔。隠れたタブのタイマーは 1 分に 1 回まで遅くなる */
const KEEP = 60_000;

/** いま見ている作品とスライドを知らせる。AI が「これ」と言われて、どれか分かるようにする */
export function useViewing(workId: string, state: string | null) {
	const latest = useRef(state);
	latest.current = state;

	useEffect(() => {
		// 分からなくても AI が聞き返せるので、届かなくても何もしない
		const tell = (touched: boolean) =>
			call("PUT", `/api/works/${workId}/view`, {
				state: latest.current,
				touched,
			}).catch(() => {});
		const onFocus = () => tell(true);
		const timer = setInterval(() => tell(false), KEEP);
		window.addEventListener("focus", onFocus);
		return () => {
			clearInterval(timer);
			window.removeEventListener("focus", onFocus);
		};
	}, [workId]);

	useEffect(() => {
		// 続けて送っている途中は知らせない
		const timer = setTimeout(() => {
			call("PUT", `/api/works/${workId}/view`, { state, touched: true }).catch(
				() => {},
			);
		}, 300);
		return () => clearTimeout(timer);
	}, [workId, state]);
}
