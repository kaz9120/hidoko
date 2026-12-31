import type { Translation } from "app-kit/copy";
import type { en } from "./en";

// snapcrop の日本語。画面の順に並べてある。人が読んで直すための一覧なので、好きに書き換えてよい。
// {name} の形の部分には、数や名前が入る。消したり名前を変えたりせず、位置だけを動かす。
// 利用規約とプライバシーポリシーの本文は app/components/legal にある。

export const ja: Translation<typeof en> = {
	site: {
		// 開いた直後の画面の見出し、リンクを貼ったときの画像、X に投稿する文
		tagline: "撮って、書いて、すぐ共有",
		// 検索結果と、リンクを貼ったときの説明
		description:
			"画面キャプチャから画像の切り抜きまで、ブラウザひとつで完結する画像エディタ",
		// 画面のいちばん下の、作者へのリンク
		author: "created by 焚き火を愛するエンジニア",
		// 言語を切り替えるリンク。相手の言語で書く
		otherLanguage: "English",
	},

	// 画像を取り込む。開いた直後の画面のボタンと、上のアイコン（マウスを乗せると出る名前）
	open: {
		capture: "画面を撮る",
		captureUnavailable: "このブラウザでは画面を撮れません",
		file: "画像を開く",
		paste: "貼り付け",
		// ボタンの下に小さく出る
		orDrop: "貼り付けやドロップでも開けます",
		// 画像をドラッグしている間に出る
		drop: "ここにドロップして開く",
		dropToReplace: "ここにドロップして差し替え",
		// 貼り付けを押したのに、画像がコピーされていないとき
		nothingToPaste: "クリップボードに画像がありません",
	},

	// 上のアイコン（マウスを乗せると出る名前）
	header: {
		undo: "元に戻す",
		redo: "やり直す",
		zoomOut: "縮小",
		zoomIn: "拡大",
		zoomLevel: "表示倍率",
		zoomFit: "画面に合わせる",
		toLight: "昼にする",
		toDark: "夜にする",
	},

	// 右上の、書き出しと共有
	save: {
		download: "PNG でダウンロード",
		downloadFailed: "画像を保存できませんでした。もう一度お試しください。",
		copy: "コピー",
		copied: "コピーしました",
		copyFailed: "コピーできませんでした。ダウンロードをお試しください。",
		// X に投稿するボタン
		share: "シェア",
	},

	// 左に縦に並ぶ道具（マウスを乗せると出る名前）。ショートカットの一覧にも出る
	tools: {
		// 道具の並びの、読み上げ用の名前
		label: "ツール",
		crop: "切り抜き",
		rect: "四角",
		arrow: "矢印",
		text: "テキスト",
		highlight: "マーカー",
		mosaic: "モザイク",
		style: "スタイル: {name}",
		// 線や矢印の描きぶり
		styles: {
			clean: "きっちり",
			sketch: "手書き",
			emphasis: "強調",
			soft: "やわらか",
		},
		color: "色",
		// 色を選ぶ窓の見出し。もう 1 つの見出しは、上の「マーカー」
		shapeColor: "図形・文字",
		// 色の丸いボタン（読み上げ用）
		colorValue: "色 {value}",
	},

	// 切り抜きの道具を選んでいるときに、上に出るバー
	crop: {
		ratio: "縦横比",
		// 比率を決めずに切り抜く
		free: "自由",
		// 「φ」と「√2」のボタンにマウスを乗せると出る
		golden: "黄金比 (1.618:1)",
		silver: "白銀比 (1.414:1)",
		// 縦長と横長を切り替えるボタン
		portrait: "縦向き",
		width: "幅 (px)",
		height: "高さ (px)",
		apply: "切り抜く",
		// 切り抜いたあとに出る 2 つのボタン
		adjust: "範囲を調整",
		reset: "全体に戻す",
	},

	// 図形や文字を選んでいるときに、上に出るバー
	selection: {
		// バーの、読み上げ用の名前
		label: "選択中の設定",
		thickness: "太さ",
		thin: "細",
		medium: "中",
		thick: "太",
		align: "文字の寄せ",
		left: "左寄せ",
		center: "中央",
		right: "右寄せ",
		bold: "太字",
		italic: "斜体",
		duplicate: "複製",
		forward: "前面へ",
		backward: "背面へ",
		delete: "削除",
	},

	canvas: {
		// 読み上げ用
		image: "編集中の画像",
		textInput: "テキストを入力",
		// 下のバー。後ろに、書き出す画像の大きさが続く
		output: "出力",
	},

	// 右上の「?」で開く、ショートカットの一覧
	shortcuts: {
		title: "キーボードショートカット",
		// 「⌥ + ドラッグ」の、キーの並びに出る
		drag: "ドラッグ",
		image: "画像",
		cropAll: "切り抜きの枠を画像全体に広げる",
		view: "表示",
		actualSize: "100% で表示",
		pan: "表示位置を動かす",
		tools: "ツール",
		style: "スタイルを変える",
		shapes: "図形・文字",
		// ⇧ を押しながら描くと、正方形、45° の矢印、水平のマーカーになる
		constrain: "形や角度をそろえる",
		cancel: "描くのをやめる・選択を外す",
		duplicateDrag: "複製して動かす",
		toFront: "最前面へ",
		toBack: "最背面へ",
		move: "1px 動かす",
		moveMore: "10px 動かす",
		resize: "四角の大きさを変える",
	},

	legal: {
		privacy: "プライバシーポリシー",
		terms: "利用規約",
		back: "snapcrop に戻る",
		updated: "最終更新日: {date}",
		// プライバシーポリシーの、外部サービスごとの表
		recipient: "送信先",
		sent: "送信される情報",
		purpose: "利用目的",
	},

	error: {
		notFound: "ページが見つかりません",
		unexpected: "エラーが起きました。ページを読み込み直してください。",
	},
};
