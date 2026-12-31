import { useCopy, useLocale } from "~/lib/locale";
import { useEmbers } from "~/lib/use-embers";

export function Hero() {
	const { profile } = useCopy();
	useEmbers();

	return (
		<header className="ykz-hero-glow relative flex min-h-[92vh] items-center overflow-hidden px-[var(--ykz-pad)] pt-[140px] pb-[88px]">
			<takibi-embers className="ykz-embers" density={36} wind="0.04" />
			<div className="relative z-[2] mx-auto w-full max-w-[1080px]">
				<div
					className="mb-6 font-mono text-[11px] tracking-[0.32em] text-brand uppercase"
					lang={useLocale() === "ja" ? "en" : "ja"}
				>
					{profile.otherName}
				</div>
				<h1 className="m-0 flex flex-col gap-1.5 font-semibold leading-[1.05] tracking-[-0.025em] text-fg-strong">
					<span className="text-[clamp(48px,7vw,84px)]">{profile.name}</span>
					<span className="text-[clamp(40px,6vw,72px)] font-medium leading-[1.1] tracking-[-0.022em] text-brand [word-break:auto-phrase]">
						{profile.tagline}
					</span>
				</h1>
			</div>
		</header>
	);
}
