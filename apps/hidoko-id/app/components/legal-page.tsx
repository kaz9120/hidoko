import type { ReactNode } from "react";
import { Link } from "react-router";
import { LocaleSwitch } from "~/components/locale-switch";
import { LogoMark } from "~/components/logo-mark";
import { useCopy, useLocale } from "~/lib/locale";

/** 利用規約とプライバシーポリシーの枠 */
export function LegalPage({
	title,
	updated,
	children,
}: {
	title: string;
	updated: string;
	children: ReactNode;
}) {
	const copy = useCopy();
	return (
		<main className="min-h-dvh bg-surface px-6 py-10 text-fg">
			<div className="mx-auto flex max-w-prose flex-col gap-8">
				<div className="flex items-center justify-between">
					<Link aria-label={copy.common.site} to="/">
						<LogoMark size={22} title={copy.common.site} />
					</Link>
					<LocaleSwitch />
				</div>
				<header className="space-y-2">
					<h1 className="font-semibold text-2xl text-fg-strong">{title}</h1>
					<p className="text-fg-muted text-sm">{updated}</p>
				</header>
				{children}
			</div>
		</main>
	);
}

export function LegalSection({
	title,
	children,
}: {
	title: string;
	children: ReactNode;
}) {
	return (
		<section className="space-y-3 text-base">
			<h2 className="font-semibold text-fg-strong text-lg">{title}</h2>
			{children}
		</section>
	);
}

export const ContactLink = () => (
	<a
		className="text-brand underline underline-offset-4 hover:text-brand-hover"
		href="https://x.com/kyamamoto9120"
		rel="noreferrer"
		target="_blank"
	>
		{useLocale() === "ja" ? "X（@kyamamoto9120）" : "X (@kyamamoto9120)"}
	</a>
);
