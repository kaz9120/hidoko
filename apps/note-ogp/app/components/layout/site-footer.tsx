import { basePath, localePath } from "app-kit/locale";
import { Link, useLocation } from "react-router";
import { useCopy, useLocale, useLocalePath } from "~/lib/locale";
import packageJson from "../../../package.json";

const X_PROFILE_URL = "https://x.com/kyamamoto9120";
const PERSONAL_SITE_URL = "https://y-kaz.com/";

/**
 * 画面最下端の静的フッター。バージョン・法務リンク・サイト帰属だけを置く。
 * 背景を `--bg-sunken` で一段沈め、エディタ本体との段差を視覚的に区切る。
 * 通常は 1 行 22px で、横幅が足りない小画面では折り返して複数行になる。
 */
export function SiteFooter() {
	const { site, legal } = useCopy();
	const path = useLocalePath();
	const { pathname } = useLocation();
	const other = useLocale() === "ja" ? "en" : "ja";
	return (
		<footer className="flex min-h-[22px] shrink-0 flex-wrap items-center gap-x-3 gap-y-0.5 border-line border-t bg-surface-sunken px-3 py-0.5 font-mono text-[10px] text-fg-muted">
			<span>v{packageJson.version}</span>
			<Sep />
			<FooterLink to={path("/privacy")}>{legal.privacy}</FooterLink>
			<Sep />
			<FooterLink to={path("/terms")}>{legal.terms}</FooterLink>
			<Sep />
			{/* 同じ画面を、もう一方の言語で開く。作りかけのカバー画像は残る */}
			<Link
				className={FOOTER_LINK}
				hrefLang={other}
				lang={other}
				to={localePath(other, basePath(pathname))}
			>
				{site.otherLanguage}
			</Link>
			<span className="ml-auto" />
			<FooterLink href={X_PROFILE_URL}>@kyamamoto9120</FooterLink>
			<Sep />
			<FooterLink href={PERSONAL_SITE_URL}>y-kaz.com ↗</FooterLink>
		</footer>
	);
}

/**
 * フッター内のリンク。ブランドカラーで示し、hover で brand-hover にする。`to` なら内部遷移 (Link)、
 * `href` なら外部リンク (別タブ)。
 */
const FOOTER_LINK =
	"text-brand transition-colors duration-(--duration-fast) ease-standard hover:text-brand-hover";

function FooterLink({
	to,
	href,
	children,
}: {
	to?: string;
	href?: string;
	children: React.ReactNode;
}) {
	if (to) {
		return (
			<Link className={FOOTER_LINK} to={to}>
				{children}
			</Link>
		);
	}
	return (
		<a className={FOOTER_LINK} href={href} rel="noreferrer" target="_blank">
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
