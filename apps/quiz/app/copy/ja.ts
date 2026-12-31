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
		news: "時事2026",
		// 復習のカードの説明
		reviewDue: "{count}問が復習の時期です",
		reviewNone: "いま復習する問題はありません",
		mockLead: "本番と同じ、1問{seconds}秒の速さで解きます。",
		minutes: "{minutes}分",
		subjects: "ジャンル",
		studied: "{done}/{total}問を学習",
		accuracy: "正答率 {rate}",
	},

	// ホームの大きなカード
	plan: {
		untilExam: "試験まで",
		days: "{days}日",
		examToday: "当日",
		examOver: "終了",
		forecast: "予想得点の目安",
		// 「312 / 目標400点」の後ろの部分
		target: "/ 目標{target}点",
		today: "今日 {done}/{goal}問",
		todayDone: "今日の目標を達成（{done}問）",
		start: "{count}問解く",
		more: "もう{count}問解く",
		short: "{count}問だけ解く",
		goalLink: "目標と予想を見る",
	},

	// ホームの、連続日数と 7 日間の印
	streak: {
		days: "{days}日連続",
		// 連続が途切れたとき
		total: "合計{days}日",
		// まだ 1 日も解いていないとき
		first: "今日が1日目",
		doneToday: "今日の分は解きました",
		// {days} には、今日解いたときの連続日数が入る
		keepGoing: "今日1問でも解くと{days}日連続です",
		// ここから下は、「今日」のほかは読み上げ用
		week: "この7日間",
		today: "今日",
		done: "解いた",
		notDone: "解いていない",
	},

	goal: {
		page: "目標",
		description: "目標の点と予想得点から、試験までの学習計画を立てます。",
		title: "目標{target}点",
		forecast: "予想得点の目安",
		range: "およそ{low}〜{high}点",
		untilExam: "{exam}まで",
		points: "{points}点",
		gap: "目標まであと{points}点です。",
		onTrack: "目標に届く見込みです。",
		passing:
			"合格には、全体で{total}点以上と、どのジャンルも{perSubject}点以上が必要です。",
		entry: "申し込みの締め切りは{date}です。",
		officialSite: "公式サイト",
		plan: "学習の計画",
		target: "目標の点",
		daily: "1日に解く数",
		dailyCount: "{count}問",
		// 計画の 3 つの段
		steps: {
			before: "試験の{rest}日前まで（あと{days}日）",
			beforeText:
				"毎日「今日の学習」を解きます。合わせて約{total}問で、まだ解いていない問題は{fresh}問です。",
			weekly: "週に1回",
			weeklyText: "100問の模試で、本番の速さに慣れます。",
			last: "最後の{rest}日間",
			lastText: "500問の模試を1回以上解き、あとは復習と時事に絞ります。",
		},
		subjects: "ジャンルごとの予想",
		outOf: "{points}点満点",
		subjectGap: "あと{points}点",
		subjectOnTrack: "目標に届く見込み",
		subjectScore: "{score}点 → 目標{target}点",
		// 前回の検定の成績を入れる欄
		baseline: {
			add: "前回の成績を入れる",
			edit: "前回の成績を直す",
			lead: "ジャンルごとの正解数（{count}問中）を入れると、予想得点が実力に近くなります。",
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
		// 例: 日本史を10問解く
		start: "{name}を{count}問解く",
		trends: "分野ごとの出題の割合",
		trendsLead: "過去3回の検定から",
		own: "自分の正答率 {rate}",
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
		none: "いま復習する問題はありません。",
		due: "復習の時期です",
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
		answered: "解いた回数",
		studied: "学習した問題",
		calendar: "解いた日",
		focus: "先に取り組む分野",
		focusLead: "出題が多く、間違えやすい分野です。",
		focusEmpty: "問題を間違えると、ここに出ます。",
		share: "出題の{rate}%",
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
		examLead:
			"{years}年の全1,500問を、AIで分類しました。公式の分類ではありません。",
		styles: "問い方",
		byYear: "{year}年 {count}問",
		practice: "{name}を練習する",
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
		current: "いまの連続",
		longest: "最長の連続",
		total: "解いた日",
		// 数の後ろに付く
		unit: "日",
		// 表の読み上げ用
		summary: "この{weeks}週間では{days}日解きました",
		since: "{date}から今日まで",
		// 色の濃さの説明
		levels: {
			none: "なし",
			half: "目標の半分まで",
			below: "目標まで",
			met: "目標達成",
		},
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
		accuracy: "正答率 {rate}",
		time: "{minutes}分（本番の速さでは{pace}分）",
		win: "{points}問の差で、あなたの勝ちです",
		lose: "{points}問の差で、相手の勝ちです",
		draw: "引き分けです",
		versus: "相手は{rival}問、あなたは{score}問正解でした。",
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
		firstDayNote: "明日も解くと、2日連続になります",
		totalDays: "これまでに合計{days}日解いています",
		streak: "{days}日連続です",
		longest: "これまでで最も長く続いています",
		nextMilestone: "次の節目は{days}日です",
		goal: "今日の目標に届きました",
		goalNote: "今日は{count}問解きました",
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
		credit: "文章は「{title}」より（{license}）",
	},

	report: {
		page: "教養の通知表",
		description:
			"10ジャンルの4択問題を解くと、教科ごとの5段階の評価と、得意に合わせた二つ名がつきます。",
		// ほかの人のリンクから開いたとき
		sharedTitle: "届いた通知表",
		getYours: "あなたの通知表も作れます",
		getYoursLead: "10教科を{count}問ずつ解きます。ログインは要りません。",
		seeYours: "自分の通知表を見る",
		tryFirst: "まず{count}問解いてみる",
		// まだできあがっていないとき
		lead: "各教科を{count}問ずつ解くと、通知表ができあがります。",
		remaining: "あと{count}問で完成",
		continue: "足りない教科を解く",
		grades: "教科ごとの評価",
		subjectRemaining: "あと{count}問",
		// できあがったとき
		share: "人に見せる",
		imageAlt: "通知表の画像",
		linkContents:
			"リンクに入るのは、評価、正答率、学習した日の数、二つ名だけです。",
		gradeRule:
			"評価は、初めて解いたときの正答率で決まります。5は85%以上、4は70%以上、3は55%以上、2は40%以上です。",
		// 分析と結果の画面にある、通知表への入口の説明
		link: "いまは「{title}」です",
		linkRemaining: "あと{count}問で完成します",
	},

	// 通知表の中身と、人に送るときの文
	reportCard: {
		label: "通知表",
		subject: "教科",
		grade: "評価（5段階）",
		accuracy: "初見の正答率",
		average: "評価の平均",
		days: "学習した日",
		dayUnit: "日",
		// 二つ名の下の一言
		even: "どの教科も同じ力で、偏りがありません。",
		remark: "{best}が得意で、{rest}に伸びしろがあります。",
		// {best} や {rest} に 2 つ入るときの、つなぎ
		and: "と",
		// X などに投稿する文。\n は改行
		text: "教養の通知表は「{title}」でした。\n初見の正答率は{rate}%。{remark}\n#教養クイズ",
		linkTitle: "教養の通知表は「{title}」 | {site}",
		linkDescription:
			"初見の正答率は{rate}%。{remark}あなたの通知表も作れます。",
		// 画像の中の文字
		imageAverage: "評価の平均 {average}",
		imageAverageDays: "評価の平均 {average}・学習 {days}日",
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
		title: "挑戦状が届きました",
		score: "{total}問中{score}問正解",
		lead: "送った人の点です。同じ{total}問を解いて、比べましょう。",
		accept: "挑戦を受ける",
		subjects: "出題：{names}",
		noLogin: "ログインは要りません。",
		broken: "挑戦状を読み取れませんでした",
		brokenHint:
			"リンクが途中で切れているかもしれません。送った人に確かめてください。",
		// 結果の画面から送るとき
		send: "挑戦状を送る",
		sendPicked:
			"解いた問題から{count}問を選んで送ります。あなたの正解は{score}問です。",
		sendSame: "同じ{count}問を解いてもらい、点を比べます。",
		linkContents: "リンクに入るのは、問題の番号と正解の数だけです。",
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
		lead: "ログインすると、ほかの端末でも続きから解けます。この端末の成績は、アカウントに足します。",
		login: "ログインする",
		optional:
			"ログインしなくても、すべての問題を解けます。成績はこの端末だけに残ります。",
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
			lead: "Claudeなどのアシスタントをつなぐと、苦手な分野や、次に何を勉強するかを相談できます。アシスタントは成績を読むだけで、書き換えません。",
			// {settings} は、下の「コネクタの設定」のリンク
			how: "Claudeでは、{settings}からカスタムコネクタを追加し、次のURLを入れます。",
			settings: "コネクタの設定",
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
