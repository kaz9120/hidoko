import emOasis from "~/images/writing-em-oasis.webp";
import shogiRoots from "~/images/writing-shogi-roots.webp";
import splitFirewood from "~/images/writing-split-firewood.webp";
import thanksLinedc from "~/images/writing-thanks-linedc.webp";
import tiredOfQuickBuilds from "~/images/writing-tired-of-quick-builds.webp";
import wantToWin from "~/images/writing-want-to-win.webp";

export type Article = {
	/** 英語の画面にも、書いたままの言葉で出す */
	title: string;
	/** YYYY-MM-DD */
	date: string;
	href: string;
	/** 記事の見出し画像 */
	image: string;
};

/** 初めて来た人に読んでほしい順。新しい順ではない */
export const ARTICLES: Article[] = [
	{
		title: "小学5年生で出会ったコンピュータ将棋と、世界9位まで",
		date: "2026-10-25",
		href: "https://note.com/kyamamoto9120/n/n63d60ff7c053",
		image: shogiRoots,
	},
	{
		title: "勝ちたい、勝ちたい、勝ちたい…！",
		date: "2026-12-01",
		href: "https://note.com/kyamamoto9120/n/nace951cce9c8",
		image: wantToWin,
	},
	{
		title: "サクッと作れる楽しさに、飽きた",
		date: "2026-08-16",
		href: "https://note.com/kyamamoto9120/n/n7bdc354dac45",
		image: tiredOfQuickBuilds,
	},
	{
		title:
			"なぜEMはまた「余白」に帰ってくるのか 〜EM Oasis #12 イベントレポート〜",
		date: "2026-06-28",
		href: "https://note.com/kyamamoto9120/n/ne9078fc0db95",
		image: emOasis,
	},
	{
		title: "ありがとう、LINE Developer Community！",
		date: "2026-12-16",
		href: "https://note.com/kyamamoto9120/n/n8786ab688721",
		image: thanksLinedc,
	},
	{
		title: "薪を割る。",
		date: "2026-12-05",
		href: "https://note.com/kyamamoto9120/n/n6c839a4749d1",
		image: splitFirewood,
	},
];

export const WRITING_LINKS = [
	{ label: "note", href: "https://note.com/kyamamoto9120" },
	{ label: "Zenn", href: "https://zenn.dev/kyamamoto9120" },
];
