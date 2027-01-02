import { Palette } from "lucide-react";
import { useRef } from "react";
import { useNavigate } from "react-router";
import {
	buttonVariants,
	Menu,
	MenuContent,
	MenuItem,
	MenuRadioGroup,
	MenuRadioItem,
	MenuSeparator,
	MenuTrigger,
	toast,
} from "takibi-design-system";
import type { WorkProps } from "~/components/work-parts";
import {
	call,
	errorText,
	preload,
	THEMES,
	type ThemeItem,
	useResource,
} from "~/lib/api";
import { useCopy } from "~/lib/locale";

/** スライドのテーマを選ぶ。選ぶとすぐに、上のスライドが変わる */
export function ThemePicker({ work, reload }: WorkProps) {
	const copy = useCopy();
	const { talk: text, themes: names } = copy;
	const navigate = useNavigate();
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
		<Menu>
			<MenuTrigger
				className={buttonVariants({
					variant: "secondary",
					className: "min-w-0 max-w-60",
				})}
			>
				<Palette aria-hidden />
				<span className="sr-only">{current && text.theme}</span>
				<span className="truncate">{current?.title ?? text.theme}</span>
			</MenuTrigger>
			<MenuContent className="max-w-72">
				<MenuRadioGroup
					onValueChange={(id) => choose(String(id))}
					value={current?.id ?? ""}
				>
					{themes.map((theme) => (
						<MenuRadioItem key={theme.id} value={theme.id}>
							<span className="truncate">{theme.title}</span>
						</MenuRadioItem>
					))}
				</MenuRadioGroup>
				<MenuSeparator />
				<MenuItem
					onClick={() => navigate("/themes")}
					onPointerEnter={() => preload(THEMES)}
				>
					<Palette aria-hidden />
					{names.compare}
				</MenuItem>
			</MenuContent>
		</Menu>
	);
}
