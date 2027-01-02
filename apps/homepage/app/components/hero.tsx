import { cn } from "takibi-design-system";
import takibi from "~/images/takibi.webp";
import { useCopy, useLocale } from "~/lib/locale";
import { useEmbers } from "~/lib/use-embers";

export function Hero() {
	const { profile } = useCopy();
	const isJapanese = useLocale() === "ja";
	useEmbers();

	return (
		<header className="relative flex min-h-[max(600px,92svh)] overflow-hidden px-[var(--ykz-pad)] pt-[clamp(104px,16svh,160px)] pb-16 min-[880px]:items-center min-[880px]:pt-24">
			{/* 本人が撮った焚き火。背景なので、読み上げには出さない */}
			<img
				alt=""
				className="ykz-hero-photo"
				fetchPriority="high"
				height={2098}
				src={takibi}
				width={1184}
			/>
			<div className="ykz-hero-shade" />
			<takibi-embers className="ykz-embers" density={24} wind="0.04" />
			<div className="relative z-[2] mx-auto w-full max-w-[1080px]">
				<div
					className="mb-4 font-mono text-xs tracking-[0.32em] text-brand uppercase"
					lang={isJapanese ? "en" : "ja"}
				>
					{profile.otherName}
				</div>
				<h1 className="m-0 font-semibold leading-[1.1] tracking-[-0.025em] text-fg-strong">
					<span
						className={cn(
							"block",
							// 英語の名前は長いので、炎に重ならない大きさにする
							isJapanese
								? "text-[clamp(44px,6.4vw,80px)]"
								: "text-[clamp(38px,4.6vw,58px)]",
						)}
					>
						{profile.name}
					</span>
					<span className="mt-2 block max-w-[12em] text-[clamp(26px,3.2vw,42px)] font-medium leading-[1.25] text-brand [word-break:auto-phrase] min-[880px]:max-w-none">
						{profile.tagline}
					</span>
				</h1>
				<p className="mt-7 mb-0 max-w-[24em] text-base leading-[1.9] text-fg [word-break:auto-phrase] min-[880px]:max-w-[34em] min-[880px]:text-lg min-[880px]:leading-[1.9]">
					{profile.promise}
				</p>
			</div>
		</header>
	);
}
