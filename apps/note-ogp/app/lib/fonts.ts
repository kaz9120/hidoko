import { UI_FONTS_HREF } from "app-kit/fonts-href";

// note OGP の台紙は本文 UI と別の書体で組むため、追加 Web フォントを読む。
//
// ウェイトは台紙が実際に使うものだけに絞る。
// ・Shippori Mincho 600 — タイトルとマストヘッドと漢数字
// ・Newsreader 500（正体）— タイトル中のラテンと数字（tsume.ts）
// ・Newsreader 400 / 500（斜体）— 号数。400 は B1 見出しのプレートだけ
// ・JetBrains Mono 600 — VOL. ラベル。UI_FONTS_HREF は 400/500 しか読まないのでここで足す
export const OGP_FONTS_HREF =
	"https://fonts.googleapis.com/css2?" +
	[
		"family=Shippori+Mincho:wght@600",
		"family=Newsreader:ital,opsz,wght@0,6..72,500;1,6..72,400;1,6..72,500",
		"family=JetBrains+Mono:wght@600",
		"display=swap",
	].join("&");

/** fonts.css に入れる書体（scripts/build-fonts.ts が読む） */
export const FONT_HREFS = [UI_FONTS_HREF, OGP_FONTS_HREF];
