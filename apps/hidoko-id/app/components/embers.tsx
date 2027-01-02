import { useEffect } from "react";

/** ログイン画面の後ろに舞う火の粉。飾りなので、画面が使えるようになってから読む。 */
export function Embers() {
	useEffect(() => {
		import("takibi-design-system/embers").catch(() => {});
	}, []);
	// 読む前から重ねて置く。読んだときに重なると、場所を取らなくなって中身が上へ動く
	return (
		<takibi-embers
			className="pointer-events-none absolute inset-0"
			density={36}
			wind="0.04"
		/>
	);
}
