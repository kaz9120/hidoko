import { basePath, localePath } from "app-kit/locale";
import { useState } from "react";
import { Link, useLocation } from "react-router";
import { LegalDialog } from "~/components/layout/legal-dialog";
import {
	PRIVACY_LAST_UPDATED,
	PrivacyContent,
} from "~/components/legal/privacy-content";
import {
	TERMS_LAST_UPDATED,
	TermsContent,
} from "~/components/legal/terms-content";
import { useCopy, useLocale } from "~/lib/locale";
import packageJson from "../../../package.json";

const X_PROFILE_URL = "https://x.com/kyamamoto9120";
const PERSONAL_SITE_URL = "https://y-kaz.com/";

/**
 * 画面最下端 22px の静的フッター。動的なアプリ状態を出すステータスバー
 * (上段) とは役割を分け、バージョン・法務リンク・サイト帰属だけを置く。
 * 背景を `--bg-sunken` で一段沈め、上段との段差を視覚的に区切る。
 *
 * 法務リンクはクリックで Dialog を開き、編集中の画像状態を保ったまま読める
 * ようにする。直リンクや外部参照のために `/privacy` / `/terms` の単独ページ
 * も残してある。
 */
export function SiteFooter() {
	const [privacyOpen, setPrivacyOpen] = useState(false);
	const [termsOpen, setTermsOpen] = useState(false);
	const { site, legal } = useCopy();
	const { pathname, search } = useLocation();
	const other = useLocale() === "ja" ? "en" : "ja";

	return (
		<>
			<footer className="flex h-[22px] shrink-0 items-center gap-3 border-line border-t bg-surface-sunken whitespace-nowrap px-3 font-mono text-[10px] text-fg-muted">
				{/* スマホの幅には、版と作者の名前までは収まらない */}
				<span className="flex gap-3 max-sm:hidden">
					<span>v{packageJson.version}</span>
					<Sep />
				</span>
				<FooterLink onClick={() => setPrivacyOpen(true)}>
					{legal.privacy}
				</FooterLink>
				<Sep />
				<FooterLink onClick={() => setTermsOpen(true)}>
					{legal.terms}
				</FooterLink>
				<Sep />
				{/* 同じ画面を、もう一方の言語で開く。編集中の画像は残る */}
				<Link
					className={LINK_CLASS}
					hrefLang={other}
					lang={other}
					to={{ pathname: localePath(other, basePath(pathname)), search }}
				>
					{site.otherLanguage}
				</Link>
				<span className="ml-auto" />
				<span className="flex gap-3 max-sm:hidden">
					<FooterLink href={X_PROFILE_URL}>{site.author}</FooterLink>
					<Sep />
				</span>
				<FooterLink href={PERSONAL_SITE_URL}>y-kaz.com ↗</FooterLink>
			</footer>
			<LegalDialog
				lastUpdated={PRIVACY_LAST_UPDATED}
				onOpenChange={setPrivacyOpen}
				open={privacyOpen}
				title={legal.privacy}
			>
				<PrivacyContent />
			</LegalDialog>
			<LegalDialog
				lastUpdated={TERMS_LAST_UPDATED}
				onOpenChange={setTermsOpen}
				open={termsOpen}
				title={legal.terms}
			>
				<TermsContent />
			</LegalDialog>
		</>
	);
}

const LINK_CLASS =
	"cursor-pointer text-brand transition-colors duration-(--duration-fast) ease-standard hover:text-brand-hover";

/** フッター内のリンク。`href` なら外部リンク (別タブ)、`onClick` なら button (Dialog を開く)。 */
function FooterLink({
	href,
	onClick,
	children,
}: {
	href?: string;
	onClick?: () => void;
	children: React.ReactNode;
}) {
	if (onClick) {
		return (
			<button className={LINK_CLASS} onClick={onClick} type="button">
				{children}
			</button>
		);
	}
	return (
		<a className={LINK_CLASS} href={href} rel="noreferrer" target="_blank">
			{children}
		</a>
	);
}

function Sep() {
	return (
		<span aria-hidden="true" className="text-fg-subtle">
			·
		</span>
	);
}
