import { Link } from "react-router";
import { useCopy, useLocalePath } from "~/lib/locale";

export function Footer() {
	const { legal, profile } = useCopy();
	const path = useLocalePath();
	return (
		<footer className="border-t border-line-subtle px-[var(--ykz-pad)] py-8">
			<div className="mx-auto flex max-w-[1080px] flex-wrap justify-between gap-x-6 gap-y-2 font-mono text-[11px] tracking-[0.06em] text-fg-subtle">
				<span>
					© {new Date().getFullYear()} {profile.name}
				</span>
				<Link
					className="transition-colors hover:text-fg-strong"
					prefetch="viewport"
					to={path("/privacy")}
				>
					{legal.privacy}
				</Link>
			</div>
		</footer>
	);
}
