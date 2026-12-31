import type { Translation } from "app-kit/copy";
import type { en } from "./en";

// y-kaz.com の日本語。ページの順に並べてある。人が読んで直すための一覧なので、好きに書き換えてよい。
// 書いたもの、登壇資料、出ているものに載せる 1 件ずつの言葉は app/data にある。

export const ja: Translation<typeof en> = {
	site: {
		// ブラウザのタブと、検索結果の見出し
		title: "y-kaz.com — 山本 一将",
		// 検索結果と、リンクを貼ったときの説明
		description: "焚き火を愛するエンジニア、山本 一将の個人サイト。",
		// 言語を切り替えるリンク。相手の言語で書く
		otherLanguage: "English",
	},

	// 開いた直後の画面
	profile: {
		name: "山本 一将",
		// 名前の上に小さく出る。相手の言語での名前
		otherName: "Kazumasa Yamamoto",
		tagline: "焚き火を愛するエンジニア。",
	},

	// 見出し。上のメニューにも同じ言葉が出る
	sections: {
		about: "自己紹介",
		writing: "書いたもの",
		talks: "登壇資料",
		// インタビューや Podcast で、取り上げてもらったもの。載せるものがあるときだけ出る
		media: "出ているもの",
		projects: "作ったもの",
	},

	// 自己紹介。はじめの 4 つは左の分類、あとは右に並ぶ項目
	about: {
		work: "仕事",
		community: "コミュニティ",
		background: "経歴",
		likes: "好きなもの",
		role: "MOSH 株式会社 Engineering Manager",
		lineApi: "LINE API Platform Evangelist",
		emOasis: "EM Oasis 運営",
		shogiChampionship: "2015年 世界コンピュータ将棋選手権 9位",
		swallows: "ヤクルトスワローズ",
		shogi: "将棋",
		camping: "キャンプ",
		dqw: "DQW",
		travel: "旅行",
		puzzles: "謎解き",
	},

	// 作ったもの
	projects: {
		snapcrop: {
			name: "snapcrop",
			description: "スクリーンショットを撮って、切り抜きや書き込みができます。",
		},
		noteOgp: {
			name: "note カバー画像",
			description: "写真とタイトルから、note のカバー画像を作れます。",
		},
	},

	// いちばん下のリンクと、開いたページの見出し。本文は app/routes/privacy.tsx にある
	legal: {
		privacy: "プライバシーポリシー",
		updated: "最終更新日: {date}",
	},

	error: {
		notFound: "ページが見つかりません",
		unexpected: "エラーが起きました。ページを読み込み直してください。",
		home: "y-kaz.com のトップへ",
	},
};
