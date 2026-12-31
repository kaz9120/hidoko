import { useCopy } from "~/lib/locale";

export function Footer() {
	const { profile } = useCopy();
	return (
		<footer className="border-t border-line-subtle px-[var(--ykz-pad)] py-8">
			<div className="mx-auto max-w-[1080px] font-mono text-[11px] tracking-[0.06em] text-fg-subtle">
				© {new Date().getFullYear()} {profile.name}
			</div>
		</footer>
	);
}
