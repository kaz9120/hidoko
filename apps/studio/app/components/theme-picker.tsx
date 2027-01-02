import { Check, Palette } from "lucide-react";
import { useRef } from "react";
import {
	buttonVariants,
	Popover,
	PopoverContent,
	PopoverTrigger,
	toast,
} from "takibi-design-system";
import { DeckThumb } from "~/components/deck-thumb";
import type { WorkProps } from "~/components/work-parts";
import {
	call,
	errorText,
	THEMES,
	type ThemeItem,
	useResource,
} from "~/lib/api";
import { useCopy } from "~/lib/locale";

/** スライドのテーマを、見本を見て選ぶ。選ぶとすぐに、上のスライドが変わる */
export function ThemePicker({ work, reload }: WorkProps) {
	const copy = useCopy();
	const { talk: text } = copy;
	const { data } = useResource<{ themes: ThemeItem[] }>(THEMES);
	const themes = data?.themes ?? [];
	const current = themes.find((t) => t.id === work.talk?.themeId);

	// 続けて選ばれたら順に送る。並べて送ると、先に選んだほうが残ることがある
	const last = useRef(Promise.resolve());
	const choose = (theme_id: string) => {
		last.current = last.current.then(() => save(theme_id));
	};
	async function save(theme_id: string) {
		try {
			await call("PATCH", `/api/works/${work.id}`, { theme_id });
			await reload();
		} catch (err) {
			toast.add({ title: errorText(copy, err), type: "danger" });
		}
	}
	return (
		<Popover>
			<PopoverTrigger
				className={buttonVariants({
					variant: "ghost",
					className: "min-w-0 max-w-60 px-3",
				})}
			>
				<Palette aria-hidden />
				<span className="sr-only">{current && text.theme}</span>
				<span className="truncate">{current?.title ?? text.theme}</span>
			</PopoverTrigger>
			<PopoverContent
				align="end"
				aria-label={text.theme}
				className="max-h-[70dvh] w-[34rem] overflow-y-auto"
			>
				<div className="grid grid-cols-2 gap-3">
					{themes.map((theme) => (
						<button
							aria-pressed={theme === current}
							className="group overflow-hidden rounded-md border border-line text-left outline-none transition-colors hover:border-line-strong focus-visible:outline-2 focus-visible:outline-focus focus-visible:outline-offset-2 aria-pressed:border-brand"
							key={theme.id}
							onClick={() => theme !== current && choose(theme.id)}
							type="button"
						>
							<DeckThumb title={theme.title} url={theme.sheetUrl} />
							<span className="flex items-center gap-2 px-3 py-2 text-fg-muted text-sm group-aria-pressed:text-fg-strong">
								<span className="min-w-0 flex-1 truncate">{theme.title}</span>
								{theme === current && (
									<Check aria-hidden className="size-4 shrink-0 text-brand" />
								)}
							</span>
						</button>
					))}
				</div>
			</PopoverContent>
		</Popover>
	);
}
