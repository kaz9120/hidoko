import { useEffect } from "react";
import { UI_FONTS_HREF } from "./fonts-href";

/**
 * アプリに置いた分（`app/fonts.css`）にない文字の書体を、画面が出てから読む。
 * 利用者が打った文字など、ソースにない文字のために要る。最初から `<link>` で読むと、
 * 届くまで画面が出ない。
 */
export function RestOfFonts({ href = UI_FONTS_HREF }: { href?: string }) {
	useEffect(() => {
		const link = document.createElement("link");
		link.rel = "stylesheet";
		link.href = href;
		// 同じ文字は、あとに書いた @font-face が使われる。アプリに置いた分を先に使わせる
		document.head.insertBefore(link, document.head.firstChild);
		return () => {
			link.remove();
		};
	}, [href]);
	return null;
}
