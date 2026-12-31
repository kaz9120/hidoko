import { ContactLink, LegalPage, LegalSection } from "~/components/legal-page";

export const meta = () => [{ title: "利用規約｜アカウント" }];

export default function TermsRoute() {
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
					<ContactLink />
					へお願いします。
				</p>
			</LegalSection>
		</LegalPage>
	);
}
