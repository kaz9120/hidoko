import devsgarden from "~/images/talk-devsgarden.webp";
import findy from "~/images/talk-findy.webp";
import komekaigi from "~/images/talk-komekaigi.webp";
import mosh from "~/images/talk-mosh.webp";

/** 題名とイベント名は、英語の画面にも書いたままの言葉で出す */
export type Talk = {
	title: string;
	event: string;
	/** YYYY-MM-DD */
	date: string;
	href: string;
};

/** これから話すもの。日付を過ぎると画面から消える。終わったら、資料と一緒に TALKS へ移す */
export const UPCOMING_TALKS: Talk[] = [
	{
		title: "Claude Code と3週間で将棋AIを作って、世界大会に出よう",
		event: "BuriKaigi 2027",
		date: "2027-01-09",
		href: "https://fortee.jp/burikaigi-2027/proposal/fd2ec402-a8ce-4aa5-8550-3178ba56c8b7",
	},
];

/** 新しい順。画像はスライドの表紙 */
export const TALKS: (Talk & { image: string })[] = [
	{
		title: "メンバー7,800人！7年続いたコミュニティのクローズに奔走した1年",
		event: "ファインディ感謝祭2026",
		date: "2026-12-10",
		href: "https://slides.y-kaz.com/2026-12-10-findy/",
		image: findy,
	},
	{
		title: "将棋 × エンジニアリング = 世界コンピュータ将棋選手権",
		event: "MOSH Tech Meetup #6",
		date: "2026-11-25",
		href: "https://slides.y-kaz.com/2026-11-25-mosh/",
		image: mosh,
	},
	{
		title: "AIに任せられるのは、磨いてきたものだけ",
		event: "KomeKaigi 2026",
		date: "2026-10-31",
		href: "https://slides.y-kaz.com/2026-10-31-komekaigi/",
		image: komekaigi,
	},
	{
		title: "強いチームの作り方は AI で変わるのか",
		event: "Dev's Garden",
		date: "2026-09-29",
		href: "https://slides.y-kaz.com/2026-09-29-devsgarden/",
		image: devsgarden,
	},
];

export const TALK_LINKS = [
	{ label: "slides.y-kaz.com", href: "https://slides.y-kaz.com/" },
	{
		label: "Docswell",
		href: "https://www.docswell.com/user/kyamamoto9120",
	},
];
