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

	// 開いている間にログインが切れたとき。画面の上に重ねて出す
	expired: {
		title: "ログインが切れました",
		lead: "もう一度ログインすると、続きから始められます。",
	},

	// 右上のメニュー
	menu: {
		open: "メニュー",
		themes: "テーマ",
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
		conflict: "ほかで書き換えられています",
		conflictLead: "新しいほうを読み込むと、自分の変更は消えます。",
		keepMine: "自分の文章を残す",
		keepTheirs: "新しいほうを読み込む",
	},

	// スライド
	talk: {
		// 題の下の切り替え
		slides: "スライド",
		storyboard: "絵コンテ",
		// AI が作る文章。話す中身の案と、話したことの記録
		plot: "プロット",
		materials: "材料",
		// 絵コンテの上と、章の名前の横に出す。話すことの長さから出した時間と、持ち時間
		time: "約 {minutes} 分",
		timeOf: "約 {minutes} 分 / {planned} 分",
		play: "再生",
		presenter: "発表者ビュー",
		// 押すと、リンクを知っている人が見られるようになり、URL が出る
		share: "共有",
		// 共有した URL の横の、開くアイコン（読み上げ用）
		open: "開く",
		preparing: "PDF は数分でできます",
		// 「…」のメニュー。もう一度共有すると、同じ URL に戻る
		stopSharing: "共有をやめる",
		// いまのテーマの名前を出すボタン（読み上げ用）と、まだ選んでいないときの表示
		theme: "テーマ",
	},

	// テーマ（スライドの見た目）
	themes: {
		page: "テーマ",
		// スライドのテーマを選ぶメニューの、いちばん下。一覧を開く
		compare: "見本を見比べる",
		// 人からもらったテーマが、もとで新しくなっているときに出すボタン
		update: "新しくする",
		// 一覧で、上のボタンがあるテーマに付ける印
		outdated: "新しい版があります",
		// 「…」のメニュー。ロゴなどを人に渡せないテーマで使う
		forbidSharing: "共有できないようにする",
		allowSharing: "共有できるようにする",
		// 使っているスライドがあって消せないとき。下にスライドの題が並ぶ
		inUse: "使っているスライドがあるので、削除できません",
		// 共有のリンクから足す画面
		add: "自分のテーマに足す",
		addLead:
			"テーマの中のコードは、使ったスライドの中身を読み、外へ送ることもできます。知っている人のものだけを足してください。",
		openMine: "テーマを開く",
		gone: "このテーマは、もう共有されていません",
	},

	// テーマの見本に出す文字。どのテーマも、この 4 枚で見せる
	sample: {
		coverName: "表紙",
		event: "イベントの名前",
		speaker: "話す人",
		affiliation: "所属",
		section: "章の名前",
		cards: "見出しは、1 行で言い切る",
		card1: "薪を組む",
		card2: "火をつける",
		card3: "炎が育つ",
		body: "本文は、短い文で書きます。",
		strong: "大事なところは、色で示します。",
		numbers: "数字は、大きく見せる",
		label: "はじめの 1 年から",
		source: "出典: 見本のための数字",
	},

	// スライドを再生する画面
	player: {
		previous: "前へ",
		next: "次へ",
		overview: "一覧",
		fullscreen: "全画面",
		// 共有したスライドの全文をコピーするボタン
		copyText: "テキストをコピー",
		copied: "コピーしました",
		pdf: "PDF",
		// 共有したテーマを見ている人が、自分のものにするボタン
		addTheme: "テーマに足す",
		// 書きかけのスライドの下に薄く出す、キーの一覧
		keys: "n: ノート ・ o: 一覧 ・ p: 発表者ビュー ・ f: 全画面",
		// 発表者ビュー
		// 持ち時間に対して、話が遅れているか進んでいるとき。{time} は 01:20 の形
		late: "{time} 遅れ",
		early: "{time} 早い",
		resetTimer: "r: タイマーをリセット",
		upNext: "次",
		end: "終わり",
		notes: "話すこと",
	},

	// 共有したスライドの全文（talk.md）の見出し。中身に合わせて、日本語だけで出す
	talkText: {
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
