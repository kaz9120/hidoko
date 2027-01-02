// 日本語の文言。en.ts の訳から始めて、人が直す。並びは en.ts と同じ（AGENTS.md の「文言」）。

import type { Translation } from "app-kit/copy";
import type { en } from "./en";

export const ja: Translation<typeof en> = {
	// 検索結果とブラウザのタブ
	site: {
		name: "ブランドスタジオ",
		title: "ブランドスタジオ｜AI と書く、記事とスライド",
		description:
			"記事とスライドの置き場です。お使いの AI アシスタントをつないで、一緒に書けます。",
	},

	// いろいろな画面で使う
	common: {
		cancel: "キャンセル",
		copyLink: "リンクをコピー",
		copied: "コピーしました",
		otherLanguage: "English",
	},

	// ログインする前の画面
	welcome: {
		lead: "AI アシスタントと、記事やスライドを書く。",
		login: "ログイン",
		// ログインしたが、まだ使えない人に出す
		notMember: "ブランドスタジオは、まだ公開の準備中です",
	},

	// 右上のメニュー
	menu: {
		open: "メニュー",
		guides: "書き方の手引き",
		connect: "AI とつなぐ",
		plan: "プラン",
		account: "アカウント",
		logout: "ログアウト",
	},

	// 作品の一覧
	works: {
		page: "作品",
		search: "検索",
		kind: "種類",
		all: "すべて",
		articles: "記事",
		talks: "スライド",
		create: "新しい記事",
		// 新しい記事の、はじめの題
		untitled: "無題",
		// 日付のない作品に出す
		draft: "下書き",
		empty: "まだ作品がありません",
		connect: "AI とつなぐ",
		noMatch: "見つかりませんでした",
	},

	// 記事
	article: {
		title: "タイトル",
		// 編集とプレビューの切り替えの、読み上げ用の名前
		view: "表示",
		edit: "編集",
		preview: "プレビュー",
		body: "本文",
		save: "保存",
		saved: "保存しました",
		addImage: "画像を追加",
		more: "その他",
		copyForNote: "note 用にコピー",
		// 上を押したあとの知らせ
		imagesLeft: "画像 {count} 枚は、note で入れてください",
		// note に貼った文章の中で、画像の場所を示す行
		noteImage: "（画像 {number}/{total}: {file}）",
		noteCaption: "（画像 {number}/{total}: {file} ｜ キャプション: {caption}）",
		openNote: "note で開く",
		importNote: "公開した記事を取り込む",
		noteUrl: "note の URL",
		importAction: "取り込む",
		// 編集している間に、AI かほかの端末が書き換えていたとき
		conflict: "この記事は、ほかで書き換えられています",
		conflictLead: "新しいほうを読み込むと、自分の変更は消えます。",
		keepMine: "自分の文章を残す",
		keepTheirs: "新しいほうを読み込む",
	},

	// スライド
	talk: {
		play: "再生",
		presenter: "発表者ビュー",
		publish: "公開",
		published: "公開中",
		// 公開の画面
		audience: "見られる人",
		link: "リンクを知っている人",
		everyone: "すべての人",
		address: "アドレス",
		addressTaken: "このアドレスは、すでに使われています",
		addressInvalid: "小文字の英数字とハイフンで入力してください",
		update: "変更を公開",
		preparing: "PDF は数分でできます",
		stop: "公開をやめる",
		stopTitle: "公開をやめますか？",
		stopLead: "リンクを開けなくなります。",
	},

	// スライドを再生する画面
	player: {
		previous: "前へ",
		next: "次へ",
		overview: "一覧",
		fullscreen: "全画面",
		// 公開したスライドの全文をコピーするボタン
		copyText: "テキストをコピー",
		copied: "コピーしました",
		pdf: "PDF",
		// 書きかけのスライドの下に薄く出す、キーの一覧
		keys: "n: ノート ・ o: 一覧 ・ p: 発表者ビュー ・ f: 全画面",
		// 発表者ビュー
		resetTimer: "r: タイマーをリセット",
		upNext: "次",
		end: "終わり",
		notes: "話すこと",
	},

	// slides.y-kaz.com の一覧。このサイトは日本語だけで出す
	slidesSite: {
		description: "焚き火を愛するエンジニア 山本一将の発表資料です。",
		owner: "山本一将",
		empty: "公開中の発表はまだありません",
		notFound: "ページが見つかりません",
		home: "発表の一覧へ",
		// 公開したスライドの全文（talk.md）の見出し
		speaker: "登壇者",
		event: "イベント",
		date: "日付",
		summary: "概要",
		onScreen: "画面に出た文字",
		said: "話したこと",
	},

	// 作品を消すときの確認
	remove: {
		action: "削除",
		title: "「{title}」を削除しますか？",
		lead: "元には戻せません。",
	},

	// 書き方の手引き
	guides: {
		page: "書き方の手引き",
		lead: "AI アシスタントが、書く前に読みます。",
		file: "手引き",
	},

	// AI とつなぐ
	connect: {
		page: "AI とつなぐ",
		// Claude と ChatGPT の下の行。押すと URL をコピーする
		url: "MCP の URL",
		claudeCode: "Claude Code",
		claudeCodeLead: "接続と、書くための skill が入ります。",
	},

	// プランと使用量
	plan: {
		page: "プラン",
		storage: "容量",
		// つないだ AI が、見た目を確かめるためにスライドを撮った回数
		checks: "今月のスライドの撮影",
		used: "{used} / {limit}",
		free: "フリー",
		plus: "プラス",
		// 作者だけのプラン。選択肢には出さない
		unlimited: "無制限",
		freePrice: "0 円",
		plusPrice: "月 500 円",
		checksLimit: "スライドの撮影 月 {count} 回",
		current: "利用中",
		// まだ申し込めないプランに出す
		soon: "準備中",
	},

	// うまくいかなかったとき
	errors: {
		default: "うまくいきませんでした。もう一度お試しください。",
		offline:
			"接続できませんでした。通信状況を確かめて、もう一度お試しください。",
		loginFailed: "ログインできませんでした。もう一度お試しください。",
		notFound: "ページが見つかりません",
		workNotFound: "この作品はありません",
		tooLarge: "画像は 20 MB までです",
		storageFull:
			"容量がいっぱいです。使っていない画像か作品を削除してください。",
		notImage: "この種類のファイルは使えません",
		notNote: "公開した note の記事の URL を入力してください",
		copyFailed: "コピーできませんでした",
		retry: "もう一度試す",
		home: "作品の一覧へ",
	},
};
