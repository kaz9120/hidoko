import { ContactLink, LegalPage, LegalSection } from "~/components/legal-page";

export const meta = () => [{ title: "プライバシーポリシー｜アカウント" }];

export default function PrivacyRoute() {
	return (
		<LegalPage title="プライバシーポリシー" updated="2026年12月30日">
			<LegalSection title="保存する情報">
				<ul className="list-disc space-y-1 pl-5">
					<li>メールアドレスと、元に戻せない形に変換したパスワード</li>
					<li>表示名とアイコンのURL（設定したとき）</li>
					<li>
						Googleでログインしたときの、Googleアカウントの識別番号とメールアドレス
					</li>
					<li>
						パスキーの公開鍵と、登録や利用の日時（登録したとき）。顔や指紋の情報は端末の中だけで使われ、届きません
					</li>
					<li>ログインした日時、IPアドレス、ブラウザの種類</li>
					<li>つないだアプリと、許可した内容</li>
					<li>
						アプリの記録。教養クイズでは、成績、目標、復習の予定、あとで見る問題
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
					<ContactLink />
					へお願いします。
				</p>
			</LegalSection>
		</LegalPage>
	);
}
