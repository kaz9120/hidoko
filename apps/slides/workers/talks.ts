// 並べる発表。題と紹介文は、ブランドスタジオで共有しているものを使う。

export interface Talk {
	/** URL になるので、公開したら変えない */
	slug: string;
	/** 共有の URL（https://studio.y-kaz.com/s/<ID>/）の ID */
	share: string;
	date: string;
	event: string;
	tag: string;
}

/** 新しい順 */
export const TALKS: Talk[] = [
	{
		slug: "2026-12-10-findy",
		share: "dde862c237d1f92936fc34",
		date: "2026-12-10",
		event: "ファインディ感謝祭2026",
		tag: "findy",
	},
	{
		slug: "2026-11-25-mosh",
		share: "d3de1ce227d97bfd42b73d",
		date: "2026-11-25",
		event: "MOSH Tech Meetup #6",
		tag: "mosh",
	},
	{
		slug: "2026-10-31-komekaigi",
		share: "f9fd666b0180b00ba6631a",
		date: "2026-10-31",
		event: "KomeKaigi 2026",
		tag: "KomeKaigi",
	},
	{
		slug: "2026-09-29-devsgarden",
		share: "dd87019e1f3a706b68e0bb",
		date: "2026-09-29",
		event: "Dev's Garden",
		tag: "DevsGarden",
	},
];
