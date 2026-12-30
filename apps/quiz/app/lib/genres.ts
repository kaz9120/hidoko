import {
	BookOpenTextIcon,
	ClapperboardIcon,
	FlaskConicalIcon,
	GlobeIcon,
	HouseIcon,
	LandmarkIcon,
	type LucideIcon,
	MapIcon,
	NewspaperIcon,
	PaletteIcon,
	TrophyIcon,
	UsersIcon,
} from "lucide-react";

/** 本番の 10 ジャンル。並びは本番の出題順で、10 問ごとに一巡する */
export const EXAM_GENRE_IDS = [
	"kotoba",
	"geo-history",
	"politics-economy",
	"society",
	"world",
	"science",
	"life",
	"sports",
	"art",
	"culture",
] as const;
export type ExamGenreId = (typeof EXAM_GENRE_IDS)[number];

/** 本番のジャンルに、独立して学ぶ時事を足したもの */
export const GENRE_IDS = [...EXAM_GENRE_IDS, "news-2026"] as const;
export type GenreId = (typeof GENRE_IDS)[number];

export const TOPIC_IDS = ["a", "b", "c", "d", "e", "f"] as const;
export type TopicId = (typeof TOPIC_IDS)[number];

export interface Genre {
	id: GenreId;
	name: string;
	icon: LucideIcon;
	/** 分野の名前。f はジャンルによってはない */
	topics: Partial<Record<TopicId, string>>;
}

const topics = (
	a: string,
	b: string,
	c: string,
	d: string,
	e: string,
	f?: string,
): Genre["topics"] => ({ a, b, c, d, e, ...(f && { f }) });

export const GENRES: Genre[] = [
	{
		id: "kotoba",
		name: "ことば",
		icon: BookOpenTextIcon,
		topics: topics(
			"ことわざ・故事成語",
			"言葉の意味",
			"漢字・読み",
			"文法・敬語・古典",
			"外国語・方言",
		),
	},
	{
		id: "geo-history",
		name: "地理・歴史",
		icon: MapIcon,
		topics: topics("日本史", "世界史", "日本地理", "世界地理", "神話・思想"),
	},
	{
		id: "politics-economy",
		name: "政治・経済",
		icon: LandmarkIcon,
		topics: topics(
			"国会・選挙",
			"内閣・行政・自治",
			"憲法・法律",
			"経済・金融",
			"税・財政",
		),
	},
	{
		id: "society",
		name: "社会",
		icon: UsersIcon,
		topics: topics(
			"労働・福祉・医療",
			"法律・司法",
			"企業・ビジネス",
			"環境・エネルギー",
			"教育・社会問題",
		),
	},
	{
		id: "world",
		name: "国際",
		icon: GlobeIcon,
		topics: topics(
			"各国の政治",
			"国際機関・条約",
			"安全保障・紛争",
			"世界経済・企業",
			"地域・文化",
		),
	},
	{
		id: "science",
		name: "自然科学",
		icon: FlaskConicalIcon,
		topics: topics("物理", "化学", "生物・医学", "地学・天文", "数学・情報"),
	},
	{
		id: "life",
		name: "生活",
		icon: HouseIcon,
		topics: topics(
			"食",
			"ファッション・美容",
			"住まい・道具・植物",
			"行事・暦・宗教",
			"健康・デジタル",
		),
	},
	{
		id: "sports",
		name: "スポーツ",
		icon: TrophyIcon,
		topics: topics(
			"野球・サッカー",
			"その他の球技",
			"陸上・水泳・体操",
			"武道・格闘技",
			"冬季・五輪・その他",
		),
	},
	{
		id: "art",
		name: "芸術",
		icon: PaletteIcon,
		topics: topics(
			"日本文学",
			"海外文学",
			"美術・建築・写真",
			"音楽",
			"舞台・映画・芸能",
		),
	},
	{
		id: "culture",
		name: "カルチャー",
		icon: ClapperboardIcon,
		topics: topics(
			"映画・テレビ・舞台",
			"音楽・アイドル",
			"漫画・アニメ・ゲーム",
			"趣味・遊び",
			"観光・読書・流行",
		),
	},
	{
		id: "news-2026",
		name: "時事2026",
		icon: NewspaperIcon,
		topics: topics(
			"国内の政治・経済",
			"国際情勢",
			"社会・災害・暮らし",
			"科学・文化",
			"スポーツ",
			"エンタメ・ネット",
		),
	},
];

export const genreById = (id: GenreId) =>
	GENRES.find((g) => g.id === id) as Genre;

export const topicIdsOf = (id: GenreId): TopicId[] =>
	TOPIC_IDS.filter((t) => genreById(id).topics[t] !== undefined);

export const isExamGenreId = (id: GenreId): id is ExamGenreId =>
	EXAM_GENRE_IDS.includes(id as ExamGenreId);

export const EXAM_GENRES = GENRES.filter((g) => isExamGenreId(g.id));

export const isGenreId = (value: string | null): value is GenreId =>
	GENRE_IDS.includes(value as GenreId);

export const isTopicId = (value: string | null): value is TopicId =>
	TOPIC_IDS.includes(value as TopicId);
