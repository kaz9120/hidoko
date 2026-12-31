import type { ReactNode } from "react";
import { Link } from "takibi-design-system";
import { QUESTION_INDEX } from "~/lib/question-index";
import { pageMeta } from "~/lib/site";

export const meta = pageMeta((copy) => ({ page: copy.shell.about }));

/** 保存する情報の説明を含むので、文章は人が決めた日本語だけを出す */
export default function About() {
	return (
		<div lang="ja" className="flex max-w-prose flex-col gap-8">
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
					記事はWikipedia、書体はGoogle
					Fontsから読み込み、アプリはCloudflareで配信しています。それぞれの事業者に、IPアドレスなどの接続の情報が送られます。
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
