import type { Translation } from "app-kit/copy";
import type { en } from "./en";

// 教養クイズの日本語。画面の順に並べてある。人が読んで直すための一覧なので、好きに書き換えてよい。
// {name} の形の部分には、数や名前が入る。消したり名前を変えたりせず、位置だけを動かす。
// 問題文と解説は app/data/questions、「このアプリについて」の文章は app/routes/about.tsx にある。

export const ja: Translation<typeof en> = {
	// ブラウザのタブ、検索結果、リンクを貼ったときの見出し
	site: {
		name: "教養クイズ",
		title: "教養クイズ — 知識検定の対策問題集",
		description:
			"知識検定の対策用に作った4択の問題集。10ジャンルと2026年の時事の問題を、解説とWikipediaの記事で周りの知識ごと学べます。",
		// 英語の画面だけに出す、「問題は日本語です」の断り。日本語では空のまま
		questionLanguage: "",
	},

	exam: {
		name: "第9回知識検定",
	},

	// いろいろな画面で使う言葉
	common: {
		backHome: "ホームへ戻る",
		cancel: "やめる",
		// 名前を並べるときの区切り
		listSeparator: "、",
		questions: "{count}問",
		notStarted: "未学習",
	},

	// 画面の上と下に、いつも出ているもの
	shell: {
		// 画面下のタブの、読み上げ用の名前
		nav: "メイン",
		home: "ホーム",
		goal: "目標",
		practice: "練習",
		review: "復習",
		stats: "分析",
		about: "このアプリについて",
		login: "ログイン",
		// 右上の人の形のアイコン（読み上げ用）
		account: "アカウント",
		// 右上の月と太陽のボタン（読み上げ用）
		toLight: "昼にする",
		toDark: "夜にする",
		// 言語を切り替えるリンク。相手の言語で書く
		otherLanguage: "English",
	},

	// 出題の種類。ホームのカード、結果の見出し、分析の記録に出る
	modes: {
		plan: "今日の学習",
		quick: "おまかせ",
		train: "ジャンル別",
		weak: "苦手克服",
		review: "復習",
		mock: "模試",
		challenge: "挑戦状",
	},

	home: {
		// 途中の問題があるときだけ、いちばん上に出るボタン
		resume: "{mode}の続きを解く（{done}/{total}）",
		// カードの並びの、読み上げ用の名前
		moreWays: "ほかの解き方",
		minutes: "{minutes}分",
		accuracy: "正答率 {rate}",
	},

	// ホームの大きなカード
	plan: {
		untilExam: "試験まで",
		days: "{days}日",
		examToday: "当日",
		examOver: "終了",
		forecast: "予想得点の目安",
		today: "今日 {done}/{goal}問",
		todayDone: "今日の目標を達成（{done}問）",
		start: "{count}問解く",
		more: "もう{count}問解く",
		short: "{count}問だけ解く",
	},

	// ホームの、連続日数と 7 日間の印
	streak: {
		days: "{days}日連続",
		// 連続が途切れたとき
		total: "合計{days}日",
		// まだ 1 日も解いていないとき
		first: "今日が1日目",
		// ここから下は、「今日」のほかは読み上げ用
		week: "この7日間",
		today: "今日",
		done: "解いた",
		notDone: "解いていない",
	},

	goal: {
		page: "目標",
		description: "目標の点と予想得点から、試験までの学習計画を立てます。",
		forecast: "予想得点の目安",
		untilExam: "{exam}まで",
		points: "{points}点",
		// 予想得点の下
		gap: "目標まであと{points}点",
		onTrack: "目標に届く見込み",
		// 公式サイトへのリンク
		entry: "申し込みは{date}まで",
		target: "目標",
		daily: "1日",
		dailyCount: "{count}問",
		subjects: "ジャンルごとの予想",
		// 例: 30 / 45点
		subjectScore: "{score} / {target}点",
		// 前回の検定の成績を入れる欄
		baseline: {
			add: "前回の成績を入れる",
			edit: "前回の成績を直す",
			lead: "ジャンルごとの正解数（{count}問中）",
			// 数を変える − と + のボタン（読み上げ用）
			less: "減らす",
			more: "増やす",
			save: "保存する",
			saved: "前回の成績を保存しました",
			imported: "前回の成績を取り込みました",
			importFailed: "成績を取り込めませんでした",
			exists: "前回の成績がすでに入っています",
			existsHint: "変えるときは「前回の成績を直す」を開いてください。",
		},
	},

	train: {
		page: "ジャンル別の練習",
		description: "知識検定の10ジャンルと2026年の時事を、分野ごとに練習します。",
		subject: "ジャンル",
		topic: "分野",
		all: "すべて",
		count: "問題数",
		countOption: "{count}問",
	},

	review: {
		page: "復習",
		description: "間違えた問題と、あとで見る問題を復習します。",
		// 下の 2 つを切り替えるボタンの、読み上げ用の名前
		show: "表示する問題",
		missed: "間違えた問題 {count}",
		saved: "あとで見る {count}",
		missedEmpty: "間違えた問題はまだありません",
		savedEmpty: "あとで見る問題はまだありません",
		savedEmptyHint: "問題の右上のしおりを押すと、ここに残ります。",
		startNew: "10問を解く",
		start: "{count}問を復習する",
		startSaved: "{count}問を解く",
		next: "次の復習は{days}日後",
		more: "もっと見る（残り{count}問）",
	},

	stats: {
		page: "分析",
		description: "自分の正答率と、知識検定の出題の傾向を見ます。",
		// 下の 2 つを切り替えるボタンの、読み上げ用の名前
		show: "表示する分析",
		mine: "自分の成績",
		exam: "出題の傾向",
		accuracy: "正答率",
		studied: "学習した問題",
		calendar: "解いた日",
		focus: "先に取り組む分野",
		bySubject: "ジャンルごとの正答率",
		history: "最近の記録",
		date: "日時",
		mode: "種類",
		correct: "正解",
		clear: "記録をすべて消す",
		// 「記録をすべて消す」を押したあとの確認
		clearTitle: "記録をすべて消しますか",
		clearLead:
			"成績、目標、復習の予定、あとで見る問題が消えます。元に戻せません。",
		clearLeadSignedIn:
			"成績、目標、復習の予定、あとで見る問題が、アカウントとほかの端末からも消えます。元に戻せません。",
		clearConfirm: "記録を消す",
		// 「出題の傾向」の初めの説明
		examLead: "{years}年の1,500問を、AIで分類しました（非公式）。",
		styles: "問い方",
	},

	// 「出題の傾向」の「問い方」の項目
	questionStyles: {
		direct: "答えを直接問う",
		choose: "「次のうち」から選ぶ",
		meaning: "言葉の意味を問う",
		image: "画像を見て答える",
		negative: "間違いを選ぶ",
	},

	// 分析の「解いた日」
	calendar: {
		longest: "最長の連続",
		total: "解いた日",
		// 数の後ろに付く
		unit: "日",
		// 表の読み上げ用
		summary: "この{weeks}週間では{days}日解きました",
	},

	// 問題を解く画面
	quiz: {
		page: "問題",
		none: "解いている問題はありません",
		missing: "この問題は見つかりませんでした",
		// 左上の × と、進み具合の棒、見出し（読み上げ用）
		quit: "中断してホームへ戻る",
		progress: "進み具合",
		number: "{mode} {number}問目",
		// 右上のしおり（読み上げ用）
		save: "あとで見る",
		correct: "正解です",
		answer: "正解は「{answer}」です",
		run: "{count}問続けて正解",
		// 選択肢の右に付く印
		correctOption: "正解",
		yourAnswer: "選んだ答え",
		dontKnow: "わからない",
		// 模試で、答えずに進むボタン
		skip: "わからないので次へ",
		previous: "前の問題へ",
		next: "次の問題へ",
		grade: "採点する",
		results: "結果を見る",
		timeLeft: "残り{time}",
		timeOver: "超過{time}",
		// 画像の下の出典。{image} は「画像」のリンク
		imageCredit: "{image}：{author}（{license}）、大きさを変更",
		image: "画像",
	},

	// 問題を読み込む間と、始められなかったとき
	load: {
		loading: "問題を読み込んでいます",
		failed: "問題を読み込めませんでした",
		failedHint: "通信を確かめて、もう一度お試しください。",
		retry: "もう一度読み込む",
		noneDue: "いま復習する問題はありません",
		noMatch: "条件に合う問題がありません",
	},

	// 解き終えたあとの画面
	result: {
		title: "{mode}の結果",
		// 大きな数字の後ろの部分
		score: "/{total}問正解",
		time: "{minutes}分（本番の速さでは{pace}分）",
		win: "あなたの勝ちです（相手は{rival}問）",
		lose: "相手の勝ちです（相手は{rival}問）",
		draw: "引き分けです",
		passed: "合格の基準を満たしました",
		failed: "合格の基準に届きませんでした",
		short: "{points}点に届かなかったジャンル：{names}",
		toGoal: "今日の目標まであと{count}問",
		retry: "間違えた{count}問を解き直す",
		next: "次の問題を解く",
		bySubject: "ジャンルごとの正解",
		missed: "間違えた問題",
		chose: "選んだ答え：{answer}",
		dontKnow: "わからない",
	},

	// 解き終えたあとに出る、続けた成果の知らせ
	highlights: {
		// 読み上げ用
		label: "今回の成果",
		firstDay: "今日の分を解きました",
		streak: "{days}日連続です",
		goal: "今日の目標に届きました",
		covered: "学習した問題が{count}問に届きました",
		perfect: "全問正解です",
		recovered: "前に間違えた{count}問に正解しました",
	},

	// 解説の下の、Wikipedia の記事
	wiki: {
		title: "周辺知識を読む",
		loading: "記事を読み込んでいます",
		failed: "記事を読み込めませんでした。",
		retry: "もう一度読み込む",
		open: "Wikipediaで開く",
		more: "Wikipediaで続きを読む",
	},

	report: {
		page: "教養の通知表",
		description:
			"10ジャンルの4択問題を解くと、教科ごとの5段階の評価と、得意に合わせた二つ名がつきます。",
		// ほかの人のリンクから開いたとき（読み上げ用）
		sharedTitle: "届いた通知表",
		seeYours: "自分の通知表を見る",
		getYours: "自分の通知表を作る",
		remaining: "あと{count}問で完成",
		// ここから下は読み上げ用
		subject: "教科",
		grade: "評価（5段階）",
		accuracyAlt: "初見の正答率{rate}%",
	},

	// 通知表の中身と、人に送るときの文
	reportCard: {
		accuracy: "初見の正答率",
		// X などに投稿する文。\n は改行
		text: "教養の通知表は「{title}」でした。\n#教養クイズ",
		linkTitle: "教養の通知表は「{title}」 | {site}",
		linkDescription: "初見の正答率は{rate}%。あなたの通知表も作れます。",
	},

	// 通知表の二つ名。変えたら、画像も作り直す
	titles: {
		kotoba: "ことばの使い手",
		"geo-history": "時代をめぐる旅人",
		"politics-economy": "しくみの読み手",
		society: "社会の観察者",
		world: "世界を見渡す人",
		science: "自然の探究者",
		life: "暮らしの知恵者",
		sports: "名勝負の語り部",
		art: "美の案内人",
		culture: "流行の目利き",
		all: "10教科の万能選手",
	},

	challenge: {
		page: "挑戦状",
		description: "届いた問題を解いて、送った人と点を比べます。",
		// 届いたリンクを開いたとき
		score: "相手は{total}問中{score}問正解",
		accept: "同じ{total}問に挑戦する",
		broken: "挑戦状を読み取れませんでした",
		brokenHint:
			"リンクが途中で切れているかもしれません。送った人に確かめてください。",
		// 結果の画面から送るとき
		send: "この{count}問で挑戦状を送る",
		// X などに投稿する文。{marks} は 🟠⚪ の並び
		text: "教養クイズの{total}問で{score}問正解しました。\n{marks}\n同じ{total}問に挑戦できます。\n#教養クイズ",
		textVersus:
			"教養クイズの{total}問で{score}問正解しました（相手は{rival}問）。\n{marks}\n同じ{total}問に挑戦できます。\n#教養クイズ",
		linkTitle: "{total}問中{score}問正解した人からの挑戦状 | {site}",
		linkDescription:
			"同じ{total}問を解いて、点を比べられます。ログインは要りません。",
	},

	// 通知表と挑戦状を送るボタン
	share: {
		share: "共有する",
		failed: "共有できませんでした",
		post: "Xに投稿",
		copy: "リンクをコピー",
		copied: "リンクをコピーしました",
		copyFailed: "リンクをコピーできませんでした",
		saveImage: "画像を保存",
	},

	account: {
		page: "アカウント",
		description: "ログインすると、成績をほかの端末でも使えます。",
		checking: "確かめています…",
		// ログインする前
		lead: "ログインすると、ほかの端末でも続きから解けます。",
		login: "ログインする",
		// ログインしたあと
		email: "メール",
		lastSync: "最後の同期",
		neverSynced: "まだしていません",
		unsent: "まだ送っていない記録",
		unsentCount: "{count}件",
		expired:
			"ログアウトされました。もう一度ログインすると、この端末の記録も同期します。",
		loginAgain: "もう一度ログインする",
		sync: "今すぐ同期する",
		synced: "同期しました",
		syncFailed: "同期できませんでした",
		syncFailedHint:
			"記録はこの端末に残っています。通信を確かめて、もう一度お試しください。",
		settings: "メールとパスワードの設定",
		logout: "ログアウトする",
		logoutLead: "この端末から成績が消えます。アカウントには残ります。",
		loggedIn: "ログインしました",
		loggedOut: "ログアウトしました",
		loginFailed: "ログインできませんでした",
		loginFailedHint: "もう一度「ログインする」を押してください。",
		checkFailed: "ログインの状態を確かめられませんでした",
		checkFailedHint: "通信を確かめて、開き直してください。",
		logoutFailed: "ログアウトできませんでした",
		logoutFailedHint: "先に同期してから、もう一度お試しください。",
		// AI アシスタント（MCP）のつなぎ方
		assistant: {
			title: "AIに学習の相談をする",
			lead: "Claudeなどに、苦手な分野や次に学ぶことを相談できます。",
			// {settings} は、下の「コネクタの設定」のリンク
			how: "{settings}に、このURLを追加します。",
			settings: "Claudeのコネクタの設定",
			copy: "URLをコピー",
			copied: "URLをコピーしました",
			copyFailed: "コピーできませんでした",
			copyFailedHint: "URLを選んでコピーしてください。",
		},
	},

	// 画面全体の知らせとエラー
	app: {
		// 前の URL（shinra.y-kaz.com）から移ってきたとき
		handedOver: "これまでの成績を引き継ぎました",
		error: "エラーが発生しました",
		notFound: "ページが見つかりません",
	},

	// ジャンルと分野の名前。a〜f は分野の記号で、f は時事だけにある
	genres: {
		kotoba: {
			name: "ことば",
			a: "ことわざ・故事成語",
			b: "言葉の意味",
			c: "漢字・読み",
			d: "文法・敬語・古典",
			e: "外国語・方言",
			f: "",
		},
		"geo-history": {
			name: "地理・歴史",
			a: "日本史",
			b: "世界史",
			c: "日本地理",
			d: "世界地理",
			e: "神話・思想",
			f: "",
		},
		"politics-economy": {
			name: "政治・経済",
			a: "国会・選挙",
			b: "内閣・行政・自治",
			c: "憲法・法律",
			d: "経済・金融",
			e: "税・財政",
			f: "",
		},
		society: {
			name: "社会",
			a: "労働・福祉・医療",
			b: "法律・司法",
			c: "企業・ビジネス",
			d: "環境・エネルギー",
			e: "教育・社会問題",
			f: "",
		},
		world: {
			name: "国際",
			a: "各国の政治",
			b: "国際機関・条約",
			c: "安全保障・紛争",
			d: "世界経済・企業",
			e: "地域・文化",
			f: "",
		},
		science: {
			name: "自然科学",
			a: "物理",
			b: "化学",
			c: "生物・医学",
			d: "地学・天文",
			e: "数学・情報",
			f: "",
		},
		life: {
			name: "生活",
			a: "食",
			b: "ファッション・美容",
			c: "住まい・道具・植物",
			d: "行事・暦・宗教",
			e: "健康・デジタル",
			f: "",
		},
		sports: {
			name: "スポーツ",
			a: "野球・サッカー",
			b: "その他の球技",
			c: "陸上・水泳・体操",
			d: "武道・格闘技",
			e: "冬季・五輪・その他",
			f: "",
		},
		art: {
			name: "芸術",
			a: "日本文学",
			b: "海外文学",
			c: "美術・建築・写真",
			d: "音楽",
			e: "舞台・映画・芸能",
			f: "",
		},
		culture: {
			name: "カルチャー",
			a: "映画・テレビ・舞台",
			b: "音楽・アイドル",
			c: "漫画・アニメ・ゲーム",
			d: "趣味・遊び",
			e: "観光・読書・流行",
			f: "",
		},
		"news-2026": {
			name: "時事2026",
			a: "国内の政治・経済",
			b: "国際情勢",
			c: "社会・災害・暮らし",
			d: "科学・文化",
			e: "スポーツ",
			f: "エンタメ・ネット",
		},
	},

	// リンクを貼ったときに出る画像の中の文字。変えたら、画像も作り直す
	image: {
		siteLine1: "10ジャンルの教養を、",
		siteLine2: "4択で試す",
		siteLead: "解説つきの4,000問以上。ログインなしで始められます。",
		challengeLine1: "この問題、",
		challengeLine2: "何問わかりますか",
		challengeScore: "{total}問中{score}問正解",
		challengeLead: "同じ10問で、点を比べませんか",
	},
};
