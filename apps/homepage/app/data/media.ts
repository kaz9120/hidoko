/** 取材やポッドキャストで、取り上げてもらったもの。新しい順 */
export type MediaItem = {
	type: "interview" | "podcast";
	outlet: string;
	/** 英語の画面にも、書いたままの言葉で出す */
	title: string;
	/** YYYY-MM-DD */
	date: string;
	href: string;
};

export const MEDIA: MediaItem[] = [
	{
		type: "podcast",
		outlet: "MOSH Tech Radio #19",
		title: "お米と日本酒と技術。KomeKaigi参加レポート",
		date: "2026-12-25",
		href: "https://open.spotify.com/episode/2BWjxHsqkvJuvHzZZHS9t5",
	},
	{
		type: "podcast",
		outlet: "ぐちポジ.fm",
		title: "ぐちポジ.fmに出演しました",
		date: "2026-04-26",
		href: "https://note.com/kyamamoto9120/n/n029875faf89a",
	},
	{
		type: "podcast",
		outlet: "MOSH Tech Radio #10",
		title: "カオスを求めてMOSHに入社した理由",
		date: "2025-07-14",
		href: "https://open.spotify.com/episode/2egF4krKTIYUeeQ6CorMLF",
	},
	{
		type: "interview",
		outlet: "Findy Engineer Lab",
		title:
			"「技術者としてこのままで大丈夫か」鉄道システム開発者が“知識0の状態”でWebエンジニアに転身した理由",
		date: "2024-11-07",
		href: "https://findy-code.io/media/articles/careershift_kyamamoto",
	},
];
