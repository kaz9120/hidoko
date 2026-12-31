import type { ReactNode } from "react";
import { Link } from "takibi-design-system";
import { useLocale } from "~/lib/locale";
import { QUESTION_INDEX } from "~/lib/question-index";
import { pageMeta } from "~/lib/site";

export const meta = pageMeta((copy) => ({ page: copy.shell.about }));

/** 原本は日本語で、英語はその訳。保存する情報の説明を含むので、どちらも人が決める */
export default function About() {
	return useLocale() === "ja" ? <Japanese /> : <English />;
}

function Japanese() {
	return (
		<div className="flex max-w-prose flex-col gap-8">
			<h1 className="font-semibold text-2xl text-fg-strong">
				このアプリについて
			</h1>

			<Section title="知識検定との関係">
				<p>
					教養クイズは、知識検定の対策用に個人が作った非公式の問題集です。検定の主催者とは関係ありません。過去の設問や画像は載せていません。
				</p>
			</Section>

			<Section title="問題の作り方">
				<p>
					収録している{QUESTION_INDEX.length}
					問は、検定の形式（4択、10ジャンル）にそろえ、2026年の時事を加えて、AIで新しく作りました。問題ごとに出典の記事を決め、答えに関わる語句がその記事にあることを機械で確かめ、別のAIに誤りを探させています。人が全文を確かめたものではないので、誤りが残っている可能性があります。
				</p>
				<p>
					誤りを見つけたら、X（
					<Link external href="https://x.com/kyamamoto9120">
						@kyamamoto9120
					</Link>
					）へお知らせください。
				</p>
			</Section>

			<Section title="Wikipediaの文章と画像">
				<p>
					「周辺知識を読む」の文章と画像は、開いたときにWikipedia日本語版から読み込みます。文章は
					<Link
						external
						href="https://creativecommons.org/licenses/by-sa/4.0/deed.ja"
					>
						CC BY-SA 4.0
					</Link>
					で公開されています。画像の作者とライセンスは、元の記事から確認できます。
				</p>
			</Section>

			<Section title="問題の画像">
				<p>
					画像を見て答える問題には、Wikimedia
					Commonsで公開されている画像を、大きさを変えて使っています。作者とライセンスは、答えたあとに画像の下へ出ます。
				</p>
			</Section>

			<Section title="予想得点">
				<p>
					アプリで初めて解いたときの正答率と、入力した前回の成績から計算した目安です。このアプリの問題は本番と難しさが同じではないので、実際の点とは差が出ます。
				</p>
			</Section>

			<Section title="保存する情報">
				<p>
					ログインしていないとき、成績、目標、復習の予定、あとで見る問題は、お使いのブラウザの中だけに保存します。別の端末には引き継がれません。分析の画面から、いつでも消せます。
				</p>
				<p>
					ログインすると、同じ情報をサーバー（Cloudflare）にも保存し、同じアカウントでログインした端末の間で同期します。画面にログイン中のアカウントを出すため、メールアドレスも読み取ります。使う目的は、この同期と表示、次に書くAIアシスタントへの受け渡しだけです。分析の画面で記録を消すと、サーバーからも消えます。アカウントを削除すると、サーバーの記録は1週間ほどで消えます。
				</p>
				<p>
					ClaudeなどのAIアシスタントをつなぐと、そのアシスタントが、成績、目標、復習の予定、間違えた問題を読み取れます。つながるのは、許可の画面で認めたときだけです。渡した情報の扱いは、それぞれの事業者の規約に従います。接続は、
					<Link external href="https://id.y-kaz.com/account/apps">
						アカウントの設定の「接続済みアプリ」
					</Link>
					からいつでも切れます。
				</p>
				<p>
					問題の難しさを知るために、解いた問題、正解したかどうか、初めて解いたかどうかを、ログインしていなくてもサーバーに送ります。残すのは問題ごとに全員分を足した数だけで、誰の解答かは記録しません。そのため、成績の記録を消しても、この数からは引かれません。
				</p>
				<p>
					記事はWikipedia、書体はGoogle
					Fontsから読み込み、アプリはCloudflareで配信しています。それぞれの事業者に、IPアドレスなどの接続の情報が送られます。
				</p>
				<p>
					使われ方を知るために、アクセス解析（Google Analytics 4とMicrosoft
					Clarity）を使っています。画面の操作も記録しますが、画面の文字と画像は伏せます。送られる情報と止め方は、
					<Link external href="https://y-kaz.com/privacy/">
						y-kaz.comのプライバシーポリシー
					</Link>
					にあります。
				</p>
			</Section>
		</div>
	);
}

function English() {
	return (
		<div className="flex max-w-prose flex-col gap-8">
			<header className="space-y-3">
				<h1 className="font-semibold text-2xl text-fg-strong">
					About this app
				</h1>
				<p>This is a translation. The Japanese version is the original.</p>
			</header>

			<Section title="Not affiliated with Chishiki Kentei">
				<p>
					Kyoyo Quiz is an unofficial practice app made by an individual for
					Chishiki Kentei, a general knowledge exam in Japan. It is not
					affiliated with the exam’s organizer and does not include past
					questions or images. The questions are in Japanese.
				</p>
			</Section>

			<Section title="How the questions are made">
				<p>
					The {QUESTION_INDEX.length} questions were newly written with AI. They
					follow the exam’s format (four choices, ten categories) and add
					current events from 2026. Each question has a source article, a
					program checks that the key words behind the answer appear in that
					article, and another AI looks for mistakes. They have not all been
					checked by a person, so some mistakes may remain.
				</p>
				<p>
					If you find a mistake, please tell{" "}
					<Link external href="https://x.com/kyamamoto9120">
						@kyamamoto9120
					</Link>{" "}
					on X.
				</p>
			</Section>

			<Section title="Wikipedia text and images">
				<p>
					The background reading shown with a question is loaded from Japanese
					Wikipedia when you open it. The text is available under{" "}
					<Link
						external
						href="https://creativecommons.org/licenses/by-sa/4.0/deed.en"
					>
						CC BY-SA 4.0
					</Link>
					. See the original article for the author and license of each image.
				</p>
			</Section>

			<Section title="Images in questions">
				<p>
					Picture questions use resized images from Wikimedia Commons. The
					author and license appear below the image after you answer.
				</p>
			</Section>

			<Section title="Estimated score">
				<p>
					This is an estimate based on how often you got questions right the
					first time in the app and the previous result you entered. The
					questions here are not the same difficulty as the real exam, so your
					actual score will differ.
				</p>
			</Section>

			<Section title="Information we store">
				<p>
					When you are not logged in, your results, goals, review schedule, and
					saved questions are stored only in your browser. They do not carry
					over to other devices. You can delete them at any time from the Stats
					screen.
				</p>
				<p>
					When you log in, the same information is also stored on a server
					(Cloudflare) and synced between devices logged in to the same account.
					Your email address is also read so that the app can show which account
					you are using. It is used only for this syncing and display, and for
					passing data to the AI assistants described next. Deleting your
					records from the Stats screen also deletes them from the server. If
					you delete your account, the records on the server are deleted in
					about a week.
				</p>
				<p>
					If you connect an AI assistant such as Claude, it can read your
					results, goals, review schedule, and the questions you got wrong. It
					is connected only if you allow it on the permission screen. How the
					information is handled after that is subject to each provider’s terms.
					You can disconnect at any time from{" "}
					<Link external href="https://id.y-kaz.com/account/apps">
						“Connected apps” in your account settings
					</Link>
					.
				</p>
				<p>
					To learn how hard each question is, the app sends the server which
					questions you answered, whether you got them right, and whether it was
					your first try, even when you are not logged in. Only totals for each
					question across all users are kept, not who answered. This also means
					that deleting your records does not lower these totals.
				</p>
				<p>
					Articles are loaded from Wikipedia, fonts are loaded from Google
					Fonts, and the app is delivered by Cloudflare. Connection information
					such as your IP address is sent to each of these providers.
				</p>
				<p>
					The app uses analytics tools (Google Analytics 4 and Microsoft
					Clarity) to understand how it is used. Interactions with the page are
					recorded, but the text and images on it are masked. For what is sent
					and how to opt out, see the{" "}
					<Link external href="https://y-kaz.com/en/privacy/">
						y-kaz.com privacy policy
					</Link>
					.
				</p>
			</Section>
		</div>
	);
}

function Section({ title, children }: { title: string; children: ReactNode }) {
	return (
		<section className="space-y-3 text-base text-fg">
			<h2 className="font-semibold text-fg-strong text-lg">{title}</h2>
			{children}
		</section>
	);
}
