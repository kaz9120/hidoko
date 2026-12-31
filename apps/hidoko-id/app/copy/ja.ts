// 画面、エラー、メールの日本語の文言。直すときは、このファイルの "" の中だけを書き換える。
//
// - {email} のような波かっこは、表示するときに値が入る場所。名前は変えない。
// - 説明を足す前に、見出し、ラベル、ボタンの言葉で伝わらないかを考える。
// - 文は「です・ます」、ボタンと見出しは短い言葉にする。
// - 利用規約とプライバシーポリシーだけは、routes/terms.tsx と routes/privacy.tsx にある。

import type { Translation } from "app-kit/copy";
import type { en } from "./en";

export const ja: Translation<typeof en> = {
	common: {
		site: "アカウント",
		email: "メールアドレス",
		password: "パスワード",
		newPassword: "新しいパスワード",
		confirmPassword: "パスワード（確認）",
		passwordRule: "英字と数字を含む12文字以上",
		passwordMismatch: "パスワードが一致しません。",
		passwordStrength: "パスワードの強さ",
		login: "ログイン",
		logout: "ログアウト",
		createAccount: "アカウントを作成",
		google: "Googleで続ける",
		or: "または",
		send: "送信",
		save: "保存",
		backToLogin: "ログインに戻る",
		loading: "読み込み中…",
		listSeparator: "、",
		otherLanguage: "English",
	},

	// 許可の画面と、接続済みアプリの一覧に出るアプリの名前。左の名前は OAUTH_RESOURCES と合わせる
	apps: {
		"note-ogp": "note カバー画像",
		quiz: "教養クイズ",
	},

	// アプリの接続を許可する画面（Claude などをつなぐとき）
	authorize: {
		page: "アプリの接続",
		title: "{client}に接続を許可しますか？",
		permissions: "許可する内容",
		useApp: "{app}のデータの利用",
		account: "アカウント",
		provider: "提供元",
		redirect: "許可後の移動先",
		loopback:
			"この端末のアプリからのリクエストです。自分で始めた接続でなければ、キャンセルしてください。",
		cancel: "キャンセル",
		approve: "許可する",
		revocable: "接続は、アカウントの設定からいつでも解除できます。",
		failed: "接続できませんでした",
		failedReason: "接続元のアプリに戻って、もう一度お試しください。",
	},

	// 許可する内容の名前。許可の画面と、接続済みアプリの一覧に出る
	scopes: {
		profile: "表示名とアバター画像の取得",
		email: "メールアドレスの取得",
	},

	login: {
		verified: "メールアドレスを確認しました。",
		forgot: "パスワードを忘れた場合",
		passkey: "パスキーでログイン",
		googleFailed: "Googleでログインできませんでした。もう一度お試しください。",
	},

	signup: {
		agree: "{terms}と{privacy}に同意する",
		terms: "利用規約",
		privacy: "プライバシーポリシー",
	},

	// 確認メール、再設定メールを送ったあとの画面
	mailSent: {
		title: "メールを送信しました",
		verify: "{email} に届いたリンクを、24時間以内に開いてください。",
		reset: "{email} に届いたリンクを、1時間以内に開いてください。",
		openInbox: "メールを開く",
		resend: "再送する",
		resendWait: "再送する（{seconds}秒後）",
		otherEmail: "別のメールアドレスを使う",
	},

	// メールのリンクから、パスワードを決める画面
	setPassword: {
		title: "パスワードを設定",
		verify:
			"登録したときと別のブラウザのため、パスワードをもう一度設定してください。",
		reset: "ほかの端末と接続済みアプリからログアウトし、パスキーも削除します。",
		submit: "設定する",
		linkDead: "このリンクは使えません",
		linkDeadReason: "期限が切れているか、すでに使われています。",
		retry: "もう一度やり直す",
	},

	reset: {
		title: "パスワードの再設定",
		lead: "再設定用のリンクをメールで送ります。",
		done: "パスワードを変更しました",
	},

	// ログインのあと、元のアプリに戻る途中の画面
	returning: {
		title: "移動しています…",
		manual: "移動しないときはこちら",
		blocked: "移動できませんでした",
		blockedReason: "元のアプリから、もう一度ログインしてください。",
	},

	// アカウントの設定。nav は、左のメニューと各ページの見出しに出る
	account: {
		nav: {
			label: "アカウントの設定",
			profile: "プロフィール",
			credentials: "メールアドレスとパスワード",
			passkeys: "パスキー",
			apps: "接続済みアプリ",
			sessions: "ログイン中の端末",
			delete: "アカウントの削除",
		},
		profile: {
			edit: "編集",
			editTitle: "プロフィールを編集",
			displayName: "表示名",
			avatarUrl: "アバター画像のURL",
			unset: "未設定",
			saved: "保存しました",
		},
		email: {
			lead: "新しいメールアドレスに届くリンクを開くと、変更されます。",
			newEmail: "新しいメールアドレス",
			submit: "確認メールを送る",
			sent: "{email} に確認メールを送信しました。",
			changed: "メールアドレスを変更しました。",
		},
		password: {
			lead: "変更すると、ほかの端末と接続済みアプリからログアウトします。",
			current: "現在のパスワード",
			submit: "変更する",
			changed: "パスワードを変更しました。",
		},
		passkeys: {
			lead: "顔認証、指紋認証、PINでログインできます。",
			empty: "パスキーはまだありません。",
			created: "{date}に登録",
			lastUsed: "{date}に使用",
			add: "パスキーを追加",
			remove: "削除",
			removeLabel: "{name}（{date}に登録）を削除",
			unsupported: "このブラウザはパスキーに対応していません。",
		},
		apps: {
			empty: "接続済みアプリはありません。",
			created: "{date}に接続",
			disconnect: "解除",
			disconnectLabel: "{name}の接続を解除",
		},
		sessions: {
			current: "この端末",
			lastSeen: "最終アクセス {time}",
			unknownDevice: "不明な端末",
			unknownBrowser: "ブラウザ",
			logoutOthers: "ほかの端末からログアウト",
			logoutOthersConfirm: "ほかの{count}台からログアウトしますか？",
		},
		delete: {
			lead: "アカウントの情報をすべて削除します。元には戻せません。",
			confirm: "確認のため、{email} と入力してください",
			submit: "アカウントを削除",
		},
	},

	// エラー。左の名前は Worker が返すコードで、ここにないコードには default を出す
	errors: {
		default: "エラーが発生しました。時間をおいて、もう一度お試しください。",
		rate_limited:
			"試行回数が多すぎます。1分ほど待ってから、もう一度お試しください。",
		bot_check_failed:
			"確認に失敗しました。ページを再読み込みして、もう一度お試しください。",
		unauthenticated: "ログインしてください。",
		reauth_required: "安全のため、もう一度ログインしてください。",
		invalid_email: "メールアドレスの形式が正しくありません。",
		invalid_password:
			"パスワードは、英字と数字を含む12文字以上にしてください。",
		invalid_credentials: "メールアドレスまたはパスワードが違います。",
		token_expired:
			"リンクが無効か、期限が切れています。もう一度やり直してください。",
		current_password_required: "現在のパスワードを入力してください。",
		current_password_mismatch: "現在のパスワードが違います。",
		email_unchanged: "現在と同じメールアドレスです。",
		email_taken: "このメールアドレスは、すでに使われています。",
		confirm_email_mismatch: "メールアドレスが一致しません。",
		invalid_avatar: "https:// で始まるURLを入力してください。",
		invalid_passkey: "パスキーを確認できませんでした。もう一度お試しください。",
		unknown_passkey:
			"このパスキーは登録されていません。別の方法でログインしてください。",
		already_registered: "この端末のパスキーは登録済みです。",
		too_many_passkeys:
			"パスキーの数が上限に達しています。使わないものを削除してください。",
		email_not_verified:
			"Googleアカウントのメールアドレスが確認されていません。Googleで確認してから、もう一度お試しください。",
		link_requires_password:
			"このメールアドレスは登録済みです。パスワードでログインしてください。",
		page_not_found: "ページが見つかりません。",
	},

	// 端末のパスキーの画面や、パスキーの一覧に出る名前
	passkeyNames: {
		service: "共通アカウント",
		unknown: "パスキー",
		apple: "Appleのパスワード",
		google: "Googleパスワードマネージャー",
		macChrome: "MacのChrome",
		windows: "Windows Hello",
		onePassword: "1Password",
		bitwarden: "Bitwarden",
	},

	// メール。body は 1 行が 1 段落になる
	mail: {
		ignore: "心当たりがない場合は、このメールを無視してください。",
		secure: "心当たりがない場合は、すぐにパスワードを再設定してください。",
		verify: {
			subject: "メールアドレスの確認",
			body: "次のリンクを24時間以内に開くと、アカウントの作成が完了します。",
		},
		reset: {
			subject: "パスワードの再設定",
			body: "次のリンクを1時間以内に開いて、新しいパスワードを設定してください。",
		},
		accountExists: {
			subject: "アカウントは登録済みです",
			body: "このメールアドレスのアカウントは、すでにあります。次のリンクからログインしてください。パスワードの再設定もできます。",
		},
		emailChange: {
			subject: "メールアドレス変更の確認",
			body: "次のリンクを24時間以内に開くと、アカウントのメールアドレスが {email} からこのアドレスに変わります。",
		},
		emailChangeNotice: {
			subject: "メールアドレスの変更を受け付けました",
			body: "新しいメールアドレスは {email} です。このアドレスに届くリンクが開かれると、変更されます。",
		},
		passkeyAdded: {
			subject: "パスキーが追加されました",
			body: "アカウントにパスキーが追加されました。",
		},
		passkeyRemoved: {
			subject: "パスキーが削除されました",
			body: "アカウントからパスキーが削除されました。",
		},
	},
};
