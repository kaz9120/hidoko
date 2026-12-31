import { LegalPage, LegalSection } from "~/components/layout/legal-page";
import { useCopy, useLocale } from "~/lib/locale";
import { pageMeta } from "~/lib/site";

export const meta = pageMeta(({ legal }) => legal.terms);

export default function Terms() {
	const { legal } = useCopy();
	return (
		<LegalPage lastUpdated="2026-06-11" title={legal.terms}>
			{useLocale() === "ja" ? <Japanese /> : <English />}
		</LegalPage>
	);
}

function Japanese() {
	return (
		<>
			<LegalSection heading="第1条（適用）">
				<p>
					本規約は、運営者（@kyamamoto9120）が個人として無償で提供するカバー画像作成ツール「note
					カバー画像」（以下「本サービス」）の利用条件を定めるものです。利用者は、本サービスを利用した時点で本規約に同意したものとみなします。
				</p>
			</LegalSection>

			<LegalSection heading="第2条（禁止事項）">
				<p>利用者は、本サービスの利用にあたり、次の行為をしてはなりません。</p>
				<ul className="list-disc space-y-1 pl-5">
					<li>法令または公序良俗に違反する行為</li>
					<li>
						第三者の著作権・肖像権・プライバシーその他の権利を侵害する画像の作成・利用
					</li>
					<li>本サービスの運営を妨害する行為</li>
				</ul>
			</LegalSection>

			<LegalSection heading="第3条（知的財産権）">
				<p>
					利用者が本サービスで作成した画像、および入力したテキストや素材画像の権利は利用者（または正当な権利者）に帰属し、その取り扱いに関する責任も利用者が負います。本サービス自体に関する著作権その他の権利は運営者に帰属します。
				</p>
			</LegalSection>

			<LegalSection heading="第4条（無保証・免責）">
				<p>
					本サービスは現状有姿で提供され、運営者はその動作・正確性・特定目的への適合性を保証しません。本サービスの利用または利用不能により利用者に生じた損害について、運営者の故意または重過失による場合を除き、運営者は責任を負いません。
				</p>
			</LegalSection>

			<LegalSection heading="第5条（サービスの変更・終了）">
				<p>
					運営者は、利用者への事前の通知なく、本サービスの内容を変更し、または提供を中断・終了することがあります。
				</p>
			</LegalSection>

			<LegalSection heading="第6条（規約の変更）">
				<p>
					運営者は、必要に応じて本規約を変更することがあります。変更後の規約は本ページに掲載した時点で効力を持ちます。
				</p>
			</LegalSection>

			<LegalSection heading="第7条（準拠法）">
				<p>本規約の解釈にあたっては、日本法を準拠法とします。</p>
			</LegalSection>
		</>
	);
}

function English() {
	return (
		<>
			<LegalSection heading="1. Scope">
				<p>This is a translation. The Japanese version is the original.</p>
				<p>
					These terms set out the conditions for using note Cover Image (the
					“Service”), a tool for making cover images provided free of charge by
					an individual, @kyamamoto9120 (the “Operator”). By using the Service,
					you agree to these terms.
				</p>
			</LegalSection>

			<LegalSection heading="2. Prohibited conduct">
				<p>You must not do any of the following when using the Service:</p>
				<ul className="list-disc space-y-1 pl-5">
					<li>Violate laws or public order and morals</li>
					<li>
						Create or use images that infringe the copyright, portrait rights,
						privacy, or other rights of others
					</li>
					<li>Interfere with the operation of the Service</li>
				</ul>
			</LegalSection>

			<LegalSection heading="3. Intellectual property">
				<p>
					Rights in the images you create with the Service, and in the text and
					source images you enter, belong to you or their rightful owners, and
					you are responsible for how they are handled. Copyright and other
					rights in the Service itself belong to the Operator.
				</p>
			</LegalSection>

			<LegalSection heading="4. No warranty and limitation of liability">
				<p>
					The Service is provided as is. The Operator makes no warranty as to
					its operation, accuracy, or fitness for a particular purpose. The
					Operator is not liable for any damage arising from the use of, or
					inability to use, the Service, except in cases of the Operator’s
					willful misconduct or gross negligence.
				</p>
			</LegalSection>

			<LegalSection heading="5. Changes to and termination of the Service">
				<p>
					The Operator may change, suspend, or end the Service without prior
					notice.
				</p>
			</LegalSection>

			<LegalSection heading="6. Changes to these terms">
				<p>
					The Operator may change these terms as needed. Changes take effect
					when they are posted on this page.
				</p>
			</LegalSection>

			<LegalSection heading="7. Governing law">
				<p>These terms are governed by the laws of Japan.</p>
			</LegalSection>
		</>
	);
}
