import type { ReactNode } from "react";
import { Link } from "takibi-design-system";
import { QUESTIONS } from "~/lib/questions";
import { pageMeta, SITE_NAME } from "~/lib/site";

export const meta = () =>
	pageMeta("このアプリについて", "問題の作り方、出典、保存する情報について。");

export default function About() {
	return (
		<div className="flex max-w-prose flex-col gap-8">
			<h1 className="font-semibold text-2xl text-fg-strong">
				このアプリについて
			</h1>

			<Section title="知識検定との関係">
				<p>
					{SITE_NAME}
					は、知識検定の対策用に個人が作った非公式の問題集です。検定の主催者とは関係ありません。過去の設問や画像は載せていません。
				</p>
			</Section>

			<Section title="問題の作り方">
				<p>
					収録している{QUESTIONS.length}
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

			<Section title="保存する情報">
				<p>
					成績、復習の予定、あとで見る問題は、お使いのブラウザの中だけに保存します。別の端末には引き継がれません。分析の画面から、いつでも消せます。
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
