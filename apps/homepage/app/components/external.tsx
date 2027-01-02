import { ArrowUpRightIcon } from "lucide-react";
import type { ComponentProps } from "react";

/** 別のタブで開くリンク */
export function External(props: ComponentProps<"a">) {
	return <a {...props} target="_blank" rel="noreferrer" />;
}

/** 見出しの右に置く、一覧へのリンク */
export function MoreLink({ href, label }: { href: string; label: string }) {
	return (
		<External
			href={href}
			className="inline-flex items-center gap-1 border-b border-transparent pb-px font-medium text-brand transition-all duration-200 hover:border-brand-hover hover:text-brand-hover"
		>
			{label}
			<ArrowUpRightIcon className="size-3.5" aria-hidden="true" />
		</External>
	);
}

/** 2026-12-10 を 2026.12.10 と出す */
export function DateText({ date }: { date: string }) {
	return (
		<time className="font-mono text-xs text-fg-subtle" dateTime={date}>
			{date.replaceAll("-", ".")}
		</time>
	);
}
