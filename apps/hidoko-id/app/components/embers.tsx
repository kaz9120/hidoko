import { useEffect } from "react";

/** ログイン画面の後ろに舞う火の粉。飾りなので、画面が使えるようになってから読む。 */
export function Embers() {
	useEffect(() => {
		import("takibi-design-system/embers").catch(() => {});
	}, []);
	return <takibi-embers density={36} wind="0.04" />;
}
