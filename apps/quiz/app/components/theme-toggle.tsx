import { MoonIcon, SunIcon } from "lucide-react";
import { Button, useThemePreference } from "takibi-design-system";
import { NamedIcon } from "~/components/named-icon";
import { useCopy } from "~/lib/locale";
import { useHydrated } from "~/lib/store";

/** 夜と昼を切り替えるボタン */
export function ThemeToggle() {
	const { shell } = useCopy();
	const { theme, setPreference } = useThemePreference();
	// prerender の HTML は夜で描かれている。hydration が終わるまでは夜として描き、差分を出さない
	const isDark = !useHydrated() || theme === "dark";
	return (
		<NamedIcon label={isDark ? shell.toLight : shell.toDark}>
			<Button
				onClick={() => setPreference(isDark ? "light" : "dark")}
				size="icon"
				variant="ghost"
			>
				{isDark ? <MoonIcon /> : <SunIcon />}
			</Button>
		</NamedIcon>
	);
}
