import { LegalPage, LegalSection } from "~/components/layout/legal-page";
import { useCopy, useLocale } from "~/lib/locale";
import { pageMeta } from "~/lib/site";

export const meta = pageMeta(({ legal }) => legal.privacy);

export default function Privacy() {
	const { legal } = useCopy();
	return (
		<LegalPage lastUpdated="2026-12-31" title={legal.privacy}>
			{useLocale() === "ja" ? <Japanese /> : <English />}
		</LegalPage>
	);
}

function Japanese() {
	return (
		<>
			<LegalSection heading="基本方針">
				<p>
					note カバー画像（以下「本サービス」）は、note のカバー画像（1280×670
					PNG）の作成をブラウザだけで完結させることを目的としたツールです。運営者（@kyamamoto9120）は、利用者の情報を集めること自体を目的とせず、本サービスの提供と改善に必要な最小限の範囲でのみ情報を扱います。
				</p>
			</LegalSection>

			<LegalSection heading="入力内容と画像の取り扱い">
				<p>
					本サービスで入力したテキスト（タイトル・号数など）とアップロードした画像は、すべて利用者のブラウザ内で処理されます。PNG
					の書き出しもブラウザ内で行われ、これらのデータが運営者のサーバーや第三者に送信されることはありません。
				</p>
			</LegalSection>

			<LegalSection heading="ブラウザに保存する情報">
				<p>
					本サービスは、リロードしても編集を再開できるよう、次の情報をブラウザの
					localStorage
					に保存します。これらは利用者の端末内にのみ保存され、外部へ送信されません。
				</p>
				<ul className="list-disc space-y-1 pl-5">
					<li>エディタの入力内容（タイトル・号数・日付などのテキスト）</li>
					<li>レイアウトと、写真を暗くする設定</li>
					<li>アップロードした画像（サイズが大きい場合は保存されません）</li>
				</ul>
				<p>これらはブラウザのサイトデータ削除機能でいつでも削除できます。</p>
			</LegalSection>

			<LegalSection heading="外部サービス">
				<p>
					本サービスは Web フォントを Google Fonts
					から読み込みます。このため、ページ表示時に利用者のブラウザから Google
					のサーバーへリクエスト（IP アドレス等を含む）が送信されます。詳細は
					Google のプライバシーポリシーを参照してください。
				</p>
				<p>
					本サービスは Cloudflare
					上でホスティングされています。配信基盤の性質上、Cloudflare
					側でアクセスに関する技術的なログが記録されることがありますが、運営者がこれを個人の特定に利用することはありません。
				</p>
				<p>
					利用状況を知るために、Google Analytics 4 と Microsoft Clarity
					を使っています。画面の操作も記録しますが、入力したテキストと画像は伏せます。送信される情報と止め方は、
					<a
						className="text-brand underline underline-offset-2 hover:text-brand-hover"
						href="https://y-kaz.com/privacy/"
						rel="noreferrer"
						target="_blank"
					>
						y-kaz.com のプライバシーポリシー
					</a>
					をご覧ください。
				</p>
			</LegalSection>

			<LegalSection heading="Cookie">
				<p>
					本サービス自身が Cookie
					を発行することはありません。上記のアクセス解析は、ブラウザに Cookie
					を保存します。
				</p>
			</LegalSection>

			<LegalSection heading="お問い合わせ">
				<p>
					本ポリシーに関するお問い合わせは、X（
					<a
						className="text-brand underline underline-offset-2 transition-colors duration-(--duration-fast) ease-standard hover:text-brand-hover"
						href="https://x.com/kyamamoto9120"
						rel="noreferrer"
						target="_blank"
					>
						@kyamamoto9120
					</a>
					）までお願いします。
				</p>
			</LegalSection>

			<LegalSection heading="改定">
				<p>
					本ポリシーは予告なく改定することがあります。改定後の内容は本ページに掲載した時点で効力を持ちます。
				</p>
			</LegalSection>
		</>
	);
}

function English() {
	return (
		<>
			<LegalSection heading="Basic policy">
				<p>This is a translation. The Japanese version is the original.</p>
				<p>
					note Cover Image (the “Service”) is a tool for making note cover
					images (1280×670 PNG) entirely in your browser. The operator
					(@kyamamoto9120) does not aim to collect information about you, and
					handles information only to the minimum extent needed to provide and
					improve the Service.
				</p>
			</LegalSection>

			<LegalSection heading="Your text and images">
				<p>
					The text you enter (such as the title and issue number) and the images
					you upload are processed entirely in your browser. The PNG is also
					created in your browser, and none of this data is sent to the
					operator’s servers or to third parties.
				</p>
			</LegalSection>

			<LegalSection heading="Information stored in your browser">
				<p>
					So that you can pick up where you left off after reloading, the
					Service saves the following in your browser’s localStorage. It is
					stored only on your device and is not sent anywhere.
				</p>
				<ul className="list-disc space-y-1 pl-5">
					<li>
						What you enter in the editor (text such as the title, issue number,
						and date)
					</li>
					<li>Your layout choice and the “Darken photo” setting</li>
					<li>The image you uploaded (large images are not saved)</li>
				</ul>
				<p>
					You can delete this at any time by clearing site data in your browser.
				</p>
			</LegalSection>

			<LegalSection heading="External services">
				<p>
					The Service loads web fonts from Google Fonts. When a page is
					displayed, your browser therefore sends a request, including your IP
					address, to Google’s servers. See Google’s privacy policy for details.
				</p>
				<p>
					The Service is hosted on Cloudflare. Cloudflare may record technical
					access logs as part of delivering the Service, but the operator does
					not use them to identify individuals.
				</p>
				<p>
					The Service uses Google Analytics 4 and Microsoft Clarity to
					understand how it is used. Interactions with the page are recorded,
					but the text you enter and your images are masked. For what is sent
					and how to opt out, see the{" "}
					<a
						className="text-brand underline underline-offset-2 hover:text-brand-hover"
						href="https://y-kaz.com/en/privacy/"
						rel="noreferrer"
						target="_blank"
					>
						y-kaz.com privacy policy
					</a>
					.
				</p>
			</LegalSection>

			<LegalSection heading="Cookies">
				<p>
					The Service itself does not set any cookies. The analytics tools above
					store cookies in your browser.
				</p>
			</LegalSection>

			<LegalSection heading="Contact">
				<p>
					For questions about this policy, contact{" "}
					<a
						className="text-brand underline underline-offset-2 hover:text-brand-hover"
						href="https://x.com/kyamamoto9120"
						rel="noreferrer"
						target="_blank"
					>
						@kyamamoto9120
					</a>{" "}
					on X.
				</p>
			</LegalSection>

			<LegalSection heading="Changes to this policy">
				<p>
					This policy may be changed without notice. Changes take effect when
					they are posted on this page.
				</p>
			</LegalSection>
		</>
	);
}
