import { ContactLink, LegalPage, LegalSection } from "~/components/legal-page";
import { useLocale } from "~/lib/locale";
import { pageMeta } from "~/lib/page-meta";

// 規約とポリシーは検索に載せてよいので、タイトルだけを使う
export const meta = () => pageMeta((copy) => copy.signup.privacy).slice(0, 1);

export default function PrivacyRoute() {
	return useLocale() === "ja" ? <Japanese /> : <English />;
}

function Japanese() {
	return (
		<LegalPage title="プライバシーポリシー" updated="2026年12月31日">
			<LegalSection title="保存する情報">
				<ul className="list-disc space-y-1 pl-5">
					<li>メールアドレスと、元に戻せない形に変換したパスワード</li>
					<li>表示名とアバター画像（設定したとき）</li>
					<li>
						Googleでログインしたときの、Googleアカウントの識別番号、メールアドレス、プロフィール画像
					</li>
					<li>
						パスキーの公開鍵と、登録や利用の日時（登録したとき）。顔や指紋の情報は端末の中だけで使われ、届きません
					</li>
					<li>ログインした日時、IPアドレス、ブラウザの種類</li>
					<li>つないだアプリと、許可した内容</li>
					<li>
						アプリの記録。教養クイズでは、成績、目標、復習の予定、あとで見る問題。ブランドスタジオでは、記事とスライドの文章と画像
					</li>
				</ul>
			</LegalSection>
			<LegalSection title="使う目的">
				<p>
					ログイン、端末の間での記録の同期、確認やパスワード再設定のメールの送信、不正な利用の防止と調査に使います。広告には使わず、販売もしません。
				</p>
			</LegalSection>
			<LegalSection title="預ける先と、渡す相手">
				<p>
					情報の保存、配信、メールの送信、ボットかどうかの確認にCloudflareを使っています。Googleでログインするときは、Googleと通信します。サーバーは日本の外にあることがあります。
				</p>
				<p>
					外部のアプリには、許可の画面で認めた範囲の情報だけを渡します。このほかには、法律で求められたときを除き、本人の同意なく第三者に渡しません。
				</p>
			</LegalSection>
			<LegalSection title="Cookie">
				<p>
					ログインした状態を保つために使います。アカウントのサイトでは、アクセス解析をしていません。
				</p>
			</LegalSection>
			<LegalSection title="確認、訂正、削除">
				<p>
					登録した情報は、設定の画面で確認し、直せます。アカウントを削除すると、アカウントの情報はすぐに消え、アプリの記録は1週間ほどで消えます。バックアップと動作の記録（ログ）は、その後もしばらく残ることがあります。
				</p>
			</LegalSection>
			<LegalSection title="変更と連絡先">
				<p>
					内容を変えるときは、このページを書き換えて日付を改めます。情報の扱いについての連絡は
					<ContactLink>X（@kyamamoto9120）</ContactLink>
					へお願いします。
				</p>
			</LegalSection>
		</LegalPage>
	);
}

function English() {
	return (
		<LegalPage title="Privacy Policy" updated="December 31, 2026">
			<p>This is a translation. The Japanese version is the original.</p>
			<LegalSection title="Information we store">
				<ul className="list-disc space-y-1 pl-5">
					<li>
						Your email address, and your password converted into a form that
						can’t be reversed
					</li>
					<li>Your display name and avatar image, if you set them</li>
					<li>
						If you log in with Google, your Google account’s identifier, email
						address, and profile picture
					</li>
					<li>
						If you register a passkey, its public key and the times it was
						registered and used. Face and fingerprint data stay on your device
						and never reach us
					</li>
					<li>
						The times you logged in, your IP address, and your browser type
					</li>
					<li>The apps you connected and what you allowed them to do</li>
					<li>
						App data. For Kyoyo Quiz, this is your results, goals, review
						schedule, and saved questions. For Brand Studio, this is the text
						and images of your articles and slides
					</li>
				</ul>
			</LegalSection>
			<LegalSection title="How we use it">
				<p>
					We use it to log you in, sync your data across devices, send
					verification and password reset emails, and prevent and investigate
					abuse. We don’t use it for advertising, and we don’t sell it.
				</p>
			</LegalSection>
			<LegalSection title="Where it is kept, and who receives it">
				<p>
					We use Cloudflare to store and deliver data, send email, and check for
					bots. When you log in with Google, we communicate with Google. The
					servers may be located outside Japan.
				</p>
				<p>
					External apps receive only the information you allow on the permission
					screen. Beyond that, we don’t share your information with third
					parties without your consent, except when required by law.
				</p>
			</LegalSection>
			<LegalSection title="Cookies">
				<p>
					We use cookies to keep you logged in. We don’t use analytics on the
					account site.
				</p>
			</LegalSection>
			<LegalSection title="Viewing, correcting, and deleting">
				<p>
					You can view and correct your information on the settings page. When
					you delete your account, your account information is deleted right
					away, and app data is deleted in about a week. Backups and system logs
					may remain for a while after that.
				</p>
			</LegalSection>
			<LegalSection title="Changes and contact">
				<p>
					When this policy changes, this page and its date will be updated. For
					questions about how your information is handled, contact us on{" "}
					<ContactLink>X (@kyamamoto9120)</ContactLink>.
				</p>
			</LegalSection>
		</LegalPage>
	);
}
