import type { ComponentType, ReactNode } from "react";

export type SceneDef = {
	/** URL と検証出力に使う安定キー */
	id: string;
	/** 状態の数。クリックごとに 0 から steps-1 まで進む */
	steps: number;
	Component: ComponentType;
	/** 状態ごとの話す内容。発表者ビューと、ノートを読むモードに出る */
	notes?: string[];
	/** 一覧と発表者ビューに出す短い名前 */
	title?: string;
};

/** step はシーンの中の状態、at はトーク全体での通しの状態 (0 始まり)、total は全状態の数 */
export type FrameProps = {
	talk: TalkDef;
	scene: SceneDef;
	index: number;
	step: number;
	at: number;
	total: number;
};

export type CoverProps = {
	/** 省略すると、トークの題。改行や強調を入れたいときに渡す */
	title?: ReactNode;
};
export type SectionProps = {
	/** 章の番号。なくてもよい */
	number?: ReactNode;
	title: ReactNode;
};

/**
 * 見た目。色と書体は CSS の変数 (base.css の先頭) で決め、ここには部品を置く。
 * どの部品も省ける。トークは @hokuchi/stage の <Cover /> と <Section /> を通して使うので、
 * 部品のないテーマに替えても壊れない
 */
export type Theme = {
	/** ロゴやフッターなどのブランド枠。シーンのパンの外に置かれ、画面に留まる */
	Frame?: ComponentType<FrameProps>;
	Cover?: ComponentType<CoverProps>;
	Section?: ComponentType<SectionProps>;
	/** 動きの性格。scale は時間の倍率 (1 が標準、大きいほどゆっくり) */
	motion?: { scale?: number };
	/** ステージの根に付けるクラス。1 つのトークで動くテーマは 1 つなので、なくても困らない */
	className?: string;
	name?: string;
};

export type TalkDef = {
	title: string;
	/** OGP と一覧に出す説明。1〜2 文 */
	description: string;
	/** 発表日 YYYY-MM-DD。省略するとディレクトリ名 (YYYY_MM_DD_<タグ>_<演題>) から読む */
	date?: string;
	/** 前の公開の URL。いまは使わない。前に作った作品に残っている */
	slug?: string;
	/** name はイベントか主催のコミュニティの名前、title はその回のイベントタイトル (例: name "Dev's Garden"、title "AI で開発が加速する今、…") */
	event?: { name: string; title?: string; url?: string };
	speaker: string;
	/** 登壇者の所属 (正式名称)。表紙に出す */
	affiliation?: string;
	/** 動きの時間の倍率。テーマの倍率に掛かる。リハーサルで速い・遅いと感じたら調整する (既定 1) */
	tempo?: number;
	/** slides.y-kaz.com に載せるか。社内向けの発表は false にする (既定は false) */
	public?: boolean;
	/** 前の書き方。作品の画面でテーマを選ぶと、そちらを使う */
	theme?: Theme;
	/** false にすると、テーマのブランド枠を出さない */
	frame?: false;
	/** ブランド枠と同じ層に足すもの。章の案内など */
	overlay?: ComponentType<FrameProps>;
	scenes: SceneDef[];
	/**
	 * トーク全体を通して残る層。背景や、シーンをまたいで育つ物 (8 枠の列が 20 年の並びになる、など) を置く。
	 * シーンの下に 1 つだけ描かれ、シーンが変わっても組み立て直されない。いまの位置は useWorld() で読む
	 */
	world?: ComponentType;
	/**
	 * シーンの切り替え方。pan (既定) はカメラが横に動き、fade はその場で入れ替わる。
	 * world でシーンをまたぐ物を見せるトークは fade にする (パンすると、残る物とシーンの中身がずれて見える)
	 */
	cut?: "pan" | "fade";
};

export const defineTheme = (theme: Theme) => theme;
export const defineTalk = (talk: TalkDef) => talk;
export const defineScene = (scene: SceneDef) => scene;
