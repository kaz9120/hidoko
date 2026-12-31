import { useEffect } from "react";
import { UI_FONTS_HREF } from "./fonts-href";

/**
 * アプリの CSS に入れた分（`app/fonts.css`）の残りの書体を、画面が出てから読む。
 * 利用者が打った文字など、ソースにない文字のために要る。最初から `<link>` で読むと、
 * 届くまで画面が出ない。
 */
export function RestOfFonts({ href = UI_FONTS_HREF }: { href?: string }) {
	useEffect(() => {
		const link = document.createElement("link");
		link.rel = "stylesheet";
		link.href = href;
		document.head.appendChild(link);
		return () => {
			link.remove();
		};
	}, [href]);
	return null;
}
