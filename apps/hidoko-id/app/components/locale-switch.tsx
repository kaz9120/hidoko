import { Languages } from "lucide-react";
import { setLocale, useCopy, useLocale } from "~/lib/locale";

/** 日本語と英語を切り替えるボタン。切り替えた先の言語の名前を出す。 */
export function LocaleSwitch() {
	const copy = useCopy();
	const other = useLocale() === "ja" ? "en" : "ja";
	return (
		<button
			type="button"
			lang={other}
			onClick={() => setLocale(other)}
			className="inline-flex cursor-pointer items-center gap-1.5 text-[13px] text-fg-muted hover:text-fg-strong"
		>
			<Languages aria-hidden className="size-4" />
			{copy.common.otherLanguage}
		</button>
	);
}
