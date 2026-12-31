import type { ReactNode } from "react";
import { cn } from "takibi-design-system";
import { LocaleSwitch } from "~/components/locale-switch";
import { LogoMark } from "~/components/logo-mark";
import { useCopy } from "~/lib/locale";

interface AuthPageProps {
	/** 中身の後ろに敷く飾り */
	backdrop?: ReactNode;
	className?: string;
	children: ReactNode;
}

/** ログインの前後で使う、中央に 1 列だけ置く画面。 */
export function AuthPage({ backdrop, className, children }: AuthPageProps) {
	const copy = useCopy();
	return (
		<main className="relative grid min-h-dvh place-items-center overflow-hidden bg-surface px-6 py-20 text-fg">
			{backdrop}
			<div className="absolute inset-x-6 top-6 flex items-center justify-between text-[13px]">
				<LogoMark size={22} title={copy.common.site} />
				<LocaleSwitch />
			</div>
			<div className={cn("relative w-full max-w-[380px]", className)}>
				{children}
			</div>
		</main>
	);
}

export function PageTitle({
	className,
	children,
}: {
	className?: string;
	children: ReactNode;
}) {
	return (
		<h1
			className={cn(
				"m-0 break-words font-medium text-[22px] text-fg-strong leading-[1.5]",
				className,
			)}
		>
			{children}
		</h1>
	);
}

export function Lead({ children }: { children: ReactNode }) {
	return (
		<p className="mt-2 mb-0 text-[13px] text-fg-muted leading-[1.75]">
			{children}
		</p>
	);
}
