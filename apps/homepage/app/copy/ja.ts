import type { Translation } from "app-kit/copy";
import type { en } from "./en";

// y-kaz.com の日本語。ページの順に並べてある。人が読んで直すための一覧なので、好きに書き換えてよい。
// 登壇、書いたもの、出ているものに載せる 1 件ずつの言葉は app/data にある。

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
		// 名前の下。MOSH のプロフィールの 1 行目と同じ
		promise:
			"「こういうことってできないのかな」が「できた！」に変わる瞬間を、一つでも多くつくりたい。",
	},

	// 見出し。上のメニューにも同じ言葉が出る
	sections: {
		about: "自己紹介",
		projects: "作ったもの",
		talks: "登壇",
		writing: "書いたもの",
		// インタビューや Podcast で、取り上げてもらったもの
		media: "出ているもの",
	},

	// 自己紹介。はじめの 3 つは、MOSH のプロフィールの文と同じ
	about: {
		work: "MOSH株式会社のエンジニアリングマネージャーです。鉄道システムの開発から28歳でWebの世界に移り、SNSマーケティングツールの開発を経て、2025年にMOSHに参画しました。",
		shogi:
			"小学5年生でコンピュータ将棋に出会い、2015年の世界コンピュータ将棋選手権で9位。7年離れていましたが、いまはAIと一緒に、もう一度挑んでいます。",
		// {name} は EM Oasis のページへのリンク
		community:
			"エンジニアリングマネージャーが本音で話せる場「{name}」も運営しています。",
		// 好きなものの一覧の、読み上げ用の名前
		likesLabel: "好きなもの",
		likes: {
			camping: "キャンプ",
			shogi: "将棋",
			swallows: "ヤクルトスワローズ",
			dqw: "DQW",
			travel: "旅行",
			puzzles: "謎解き",
		},
	},

	// 作ったもの。先頭の 1 件は大きく出る
	projects: {
		himawari: {
			name: "ひまわり",
			description:
				"将棋AI。コードはAIに任せ、何を採るかは私が決めながら、2027年5月の世界コンピュータ将棋選手権を目指しています。",
		},
		quiz: {
			name: "教養クイズ",
			description: "幅広い教養を、10問ずつ解けるクイズです。",
		},
		snapcrop: {
			name: "snapcrop",
			description: "スクリーンショットを撮って、切り抜きや書き込みができます。",
		},
		noteOgp: {
			name: "note カバー画像",
			description: "写真とタイトルから、note のカバー画像を作れます。",
		},
	},

	// 登壇
	talks: {
		// まだ話していない登壇に付く印。日付を過ぎると、印ごと消える
		next: "次の登壇",
	},

	// ページの最後の呼びかけ
	contact: {
		title: "話しかけてください",
		body: "登壇、執筆、コミュニティのご相談は、X の DM へどうぞ。",
		button: "X で DM を送る",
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
