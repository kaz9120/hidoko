import { MoonIcon, SunIcon } from "lucide-react";
import { useEffect, useState } from "react";
import {
	Button,
	Tooltip,
	TooltipContent,
	TooltipTrigger,
	useThemePreference,
} from "takibi-design-system";
import { useCopy } from "~/lib/locale";

/**
 * アプリの夜と昼を切り替えるボタン。書き出すカバー画像の色は変わらない。
 *
 * 設定は Takibi の useThemePreference で localStorage の `takibi-theme` に保存し、
 * 切り替えは Takibi の setTheme が画面全体を 1 回のクロスフェードで行う。
 */
export function ThemeToggle() {
	const { header } = useCopy();
	const { theme, setPreference } = useThemePreference();
	const [mounted, setMounted] = useState(false);
	useEffect(() => {
		setMounted(true);
	}, []);
	// prerender の HTML は夜で描かれている。hydration が済むまでは夜として描き、
	// 描く前に昼を当てた画面でも React の hydration 不一致を起こさない
	const isDark = !mounted || theme === "dark";
	const nextLabel = isDark ? header.toLight : header.toDark;

	return (
		<Tooltip>
			<TooltipTrigger
				render={
					<Button
						aria-label={nextLabel}
						onClick={() => setPreference(isDark ? "light" : "dark")}
						size="icon-sm"
						variant="ghost"
					/>
				}
			>
				{isDark ? <SunIcon /> : <MoonIcon />}
			</TooltipTrigger>
			<TooltipContent>{nextLabel}</TooltipContent>
		</Tooltip>
	);
}
