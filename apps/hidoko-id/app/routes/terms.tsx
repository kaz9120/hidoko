import { ContactLink, LegalPage, LegalSection } from "~/components/legal-page";
import { useLocale } from "~/lib/locale";
import { pageMeta } from "~/lib/page-meta";

// 規約とポリシーは検索に載せてよいので、タイトルだけを使う
export const meta = () => pageMeta((copy) => copy.signup.terms).slice(0, 1);

export default function TermsRoute() {
	return useLocale() === "ja" ? <Japanese /> : <English />;
}

function Japanese() {
	return (
		<LegalPage title="利用規約" updated="2026年12月30日">
			<LegalSection title="このアカウントについて">
				<p>
					焚き火を愛するエンジニア（以下、運営者）が個人で作るアプリに、共通でログインするためのアカウントです。利用は無料です。アカウントを作ると、この規約に同意したものとします。
				</p>
			</LegalSection>
			<LegalSection title="アカウントの管理">
				<p>
					自分が受け取れるメールアドレスで登録してください。パスワードは他の人に教えず、他のサービスと同じものを使わないでください。アカウントは、設定の画面からいつでも削除できます。
				</p>
			</LegalSection>
			<LegalSection title="してはいけないこと">
				<ul className="list-disc space-y-1 pl-5">
					<li>他の人になりすますこと、他の人のアカウントを使うこと</li>
					<li>不正なアクセスや、サーバーに大きな負荷をかけること</li>
					<li>法律に反すること、他の人の権利を侵すこと</li>
				</ul>
				<p>
					これらがあったときは、予告なくアカウントを止めたり、削除したりすることがあります。
				</p>
			</LegalSection>
			<LegalSection title="変更、終了、責任">
				<p>
					個人が運営しているため、アプリやアカウントの機能は、予告なく変わったり、止まったり、終わったりすることがあります。保存した情報が失われないように努めますが、保証はできません。
				</p>
				<p>
					利用によって生じた損害について、運営者に故意または重い過失がある場合を除き、責任を負いません。
				</p>
			</LegalSection>
			<LegalSection title="規約の変更と連絡先">
				<p>
					規約を変えるときは、このページを書き換えて日付を改めます。この規約には日本法を適用します。連絡は
					<ContactLink>X（@kyamamoto9120）</ContactLink>
					へお願いします。
				</p>
			</LegalSection>
		</LegalPage>
	);
}

function English() {
	return (
		<LegalPage title="Terms of Service" updated="December 30, 2026">
			<p>This is a translation. The Japanese version is the original.</p>
			<LegalSection title="About this account">
				<p>
					This is a shared account for logging in to apps made by an individual
					developer, “an engineer who loves campfires” (the “Operator”). It is
					free to use. By creating an account, you agree to these terms.
				</p>
			</LegalSection>
			<LegalSection title="Managing your account">
				<p>
					Sign up with an email address that you can receive mail at. Don’t
					share your password with anyone or reuse a password from another
					service. You can delete your account at any time from the settings
					page.
				</p>
			</LegalSection>
			<LegalSection title="Prohibited conduct">
				<ul className="list-disc space-y-1 pl-5">
					<li>Impersonating others or using someone else’s account</li>
					<li>
						Unauthorized access, or placing an excessive load on the servers
					</li>
					<li>Breaking the law or infringing the rights of others</li>
				</ul>
				<p>
					If any of these occur, your account may be suspended or deleted
					without notice.
				</p>
			</LegalSection>
			<LegalSection title="Changes, termination, and liability">
				<p>
					Because this service is run by an individual, the apps and account
					features may change, stop, or end without notice. Reasonable efforts
					are made to keep your saved data from being lost, but this can’t be
					guaranteed.
				</p>
				<p>
					The Operator is not liable for any damage arising from use of the
					service, except in cases of the Operator’s willful misconduct or gross
					negligence.
				</p>
			</LegalSection>
			<LegalSection title="Changes to these terms, and contact">
				<p>
					When these terms change, this page and its date will be updated. These
					terms are governed by the laws of Japan. For inquiries, contact us on{" "}
					<ContactLink>X (@kyamamoto9120)</ContactLink>.
				</p>
			</LegalSection>
		</LegalPage>
	);
}
