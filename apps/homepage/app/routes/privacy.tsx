import { fill } from "app-kit/copy";
import { basePath, localeMeta, localeOf, localePath } from "app-kit/locale";
import type { ReactNode } from "react";
import { Link, type MetaFunction, useLocation } from "react-router";
import { Footer } from "~/components/footer";
import { getCopy } from "~/copy";
import { useCopy, useLocale, useLocalePath } from "~/lib/locale";

const LAST_UPDATED = "2026-12-31";

export const meta: MetaFunction = ({ location }) => [
	{
		title: `${getCopy(localeOf(location.pathname)).legal.privacy} — y-kaz.com`,
	},
	...localeMeta("https://y-kaz.com/", location.pathname),
];

/**
 * アクセス解析の説明を、アプリの分もここにまとめる。各アプリのポリシーからリンクされる。
 * 原本は日本語で、英語はその訳。どちらも人が決める。
 */
export default function Privacy() {
	const { legal, site } = useCopy();
	const { pathname } = useLocation();
	const path = useLocalePath();
	const locale = useLocale();
	const other = locale === "ja" ? "en" : "ja";
	return (
		<div className="flex min-h-dvh flex-col">
			<header className="flex items-center justify-between px-[var(--ykz-pad)] py-3.5 text-[13.5px] text-fg-muted">
				<Link
					className="font-mono transition-colors hover:text-fg-strong"
					prefetch="viewport"
					to={path("/")}
				>
					y-kaz.com
				</Link>
				<Link
					className="transition-colors hover:text-fg-strong"
					hrefLang={other}
					lang={other}
					to={localePath(other, basePath(pathname))}
				>
					{site.otherLanguage}
				</Link>
			</header>
			<main className="mx-auto w-full max-w-[68ch] flex-1 space-y-8 px-6 py-10 text-fg">
				<div>
					<h1 className="font-semibold text-2xl text-fg-strong">
						{legal.privacy}
					</h1>
					<p className="mt-2 font-mono text-fg-subtle text-xs">
						{fill(legal.updated, { date: LAST_UPDATED })}
					</p>
				</div>
				{locale === "ja" ? <Japanese /> : <English />}
			</main>
			<Footer />
		</div>
	);
}

function Japanese() {
	return (
		<>
			<Section title="アクセス解析">
				<p>
					y-kaz.com、snapcrop、note
					カバー画像、教養クイズでは、使われ方を知って改善するために、次の 2
					つを使っています。ログインとアカウントの画面（id.y-kaz.com）では使っていません。
				</p>
				<ul className="list-disc space-y-2 pl-5">
					<li>
						<ExternalLink href="https://policies.google.com/privacy">
							Google Analytics 4
						</ExternalLink>
						（Google、米国）: ページの URL
						とタイトル、どこから来たか、滞在時間、ブラウザと端末の種類、IP
						アドレスが送られます。
					</li>
					<li>
						<ExternalLink href="https://privacy.microsoft.com/ja-jp/privacystatement">
							Microsoft Clarity
						</ExternalLink>
						（Microsoft、米国）:
						上の情報に加えて、クリックやスクロールなどの画面の操作が記録されます。アプリに入れた文字と画像、クイズの成績は伏せます。
					</li>
				</ul>
				<p>
					どちらもブラウザに Cookie を保存します（Google は最長 2 年、Microsoft
					は最長 1 年）。止めるには、ブラウザの設定でこのサイトの Cookie
					とトラッキングをブロックしてください。Google の分は
					<ExternalLink href="https://tools.google.com/dlpage/gaoptout">
						Google のアドオン
					</ExternalLink>
					でも止められます。
				</p>
				<p>
					欧州経済領域（EEA）、イギリス、スイスからのアクセスは計測しません。
				</p>
			</Section>
			<Section title="書体と配信">
				<p>
					書体は Google Fonts から読み込み、サイトは Cloudflare
					で配信しています。それぞれに、IP
					アドレスなどの接続の情報が送られます。
				</p>
			</Section>
			<Section title="お問い合わせ">
				<p>
					X の
					<ExternalLink href="https://x.com/kyamamoto9120">
						@kyamamoto9120
					</ExternalLink>
					へお願いします。
				</p>
			</Section>
		</>
	);
}

function English() {
	return (
		<>
			<p className="text-fg-muted text-sm">
				This is a translation. The Japanese version is the original.
			</p>
			<Section title="Analytics">
				<p>
					y-kaz.com, snapcrop, note Cover Image, and Kyoyo Quiz use the two
					tools below to understand how they are used and improve them. The
					login and account site (id.y-kaz.com) does not use them.
				</p>
				<ul className="list-disc space-y-2 pl-5">
					<li>
						<ExternalLink href="https://policies.google.com/privacy">
							Google Analytics 4
						</ExternalLink>{" "}
						(Google, United States) receives the URL and title of each page,
						where you came from, time spent, your browser and device type, and
						your IP address.
					</li>
					<li>
						<ExternalLink href="https://privacy.microsoft.com/en-us/privacystatement">
							Microsoft Clarity
						</ExternalLink>{" "}
						(Microsoft, United States) receives the same information and also
						records interactions such as clicks and scrolling. Text and images
						you add to the apps, and your quiz results, are masked.
					</li>
				</ul>
				<p>
					Both store cookies in your browser (Google for up to 2 years,
					Microsoft for up to 1 year). To opt out, block cookies and tracking
					for this site in your browser settings. For Google, you can also use{" "}
					<ExternalLink href="https://tools.google.com/dlpage/gaoptout">
						Google’s opt-out add-on
					</ExternalLink>
					.
				</p>
				<p>
					Visits from the European Economic Area, the United Kingdom, and
					Switzerland are not measured.
				</p>
			</Section>
			<Section title="Fonts and hosting">
				<p>
					Fonts are loaded from Google Fonts, and the site is delivered by
					Cloudflare. Connection information such as your IP address is sent to
					each of them.
				</p>
			</Section>
			<Section title="Contact">
				<p>
					<ExternalLink href="https://x.com/kyamamoto9120">
						@kyamamoto9120
					</ExternalLink>{" "}
					on X
				</p>
			</Section>
		</>
	);
}

function Section({ title, children }: { title: string; children: ReactNode }) {
	return (
		<section className="space-y-3">
			<h2 className="font-semibold text-fg-strong text-lg">{title}</h2>
			<div className="space-y-3 text-sm leading-relaxed">{children}</div>
		</section>
	);
}

function ExternalLink({ href, children }: { href: string; children: string }) {
	return (
		<a
			className="text-brand underline underline-offset-2 hover:text-brand-hover"
			href={href}
			rel="noreferrer"
			target="_blank"
		>
			{children}
		</a>
	);
}
