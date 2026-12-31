import { fill } from "app-kit/copy";
import {
	CropIcon,
	Grid3X3Icon,
	HighlighterIcon,
	MoveUpRightIcon,
	PencilIcon,
	RulerIcon,
	SquareIcon,
	StarIcon,
	TypeIcon,
	WavesIcon,
} from "lucide-react";
import {
	Button,
	Menu,
	MenuContent,
	MenuRadioGroup,
	MenuRadioItem,
	MenuShortcut,
	MenuTrigger,
	Popover,
	PopoverContent,
	PopoverTrigger,
	Toggle,
	Tooltip,
	TooltipContent,
	TooltipTrigger,
} from "takibi-design-system";
import {
	type ActiveTool,
	type StylePresetId,
	useSnapcrop,
} from "~/contexts/snapcrop-context";
import { HIGHLIGHT_PRESET_COLORS } from "~/lib/highlight-engine";
import { useCopy } from "~/lib/locale";
import { PRESET_COLORS } from "~/lib/rect-engine";
import { STYLE_PRESET_ORDER } from "~/lib/style-presets";

type ToolDef = {
	id: ActiveTool;
	icon: typeof CropIcon;
	shortcut: string;
};

const TOOLS: ToolDef[] = [
	{ id: "crop", icon: CropIcon, shortcut: "V" },
	{ id: "rect", icon: SquareIcon, shortcut: "R" },
	{ id: "arrow", icon: MoveUpRightIcon, shortcut: "A" },
	{ id: "text", icon: TypeIcon, shortcut: "T" },
	{ id: "highlight", icon: HighlighterIcon, shortcut: "H" },
	{ id: "mosaic", icon: Grid3X3Icon, shortcut: "M" },
];

/**
 * スタイルプリセットを視覚で区別するためのアイコン (Issue #145)。lucide に
 * 「同じモチーフのテイスト違い 4 種」のような専用セットは無いため、各
 * プリセットの世界観に近いアイコンを 1 つずつ選んだ。
 */
const STYLE_PRESET_ICONS: Record<StylePresetId, typeof CropIcon> = {
	clean: RulerIcon,
	sketch: PencilIcon,
	emphasis: StarIcon,
	soft: WavesIcon,
};

/**
 * キャンバス左端の編集ツール選択レール。画像があるときだけ表示する。
 * 上から「ツール」→ 区切り →「スタイル」(Issue #145) の順で並べる
 * (確定仕様: snapcrop 新デザイン 最終版 / RailAnatomy)。「色」のレール末尾
 * 集約は Phase 1b の別 PR で乗せる。
 */
export function ToolRail() {
	const {
		image,
		activeTool,
		setActiveTool,
		stylePreset,
		setStylePreset,
		rectDefaults,
		highlightDefaults,
		setSharedFigureColor,
		setMarkerColor,
	} = useSnapcrop();
	const { tools } = useCopy();
	const styleLabel = fill(tools.style, { name: tools.styles[stylePreset] });

	// 画像が未ロードのときは「ツール無効」を視覚で伝えるために透過 + 操作不可で
	// 残す (確定仕様: snapcrop 新デザイン 最終版 / FinalEmpty)。Issue #148。
	// 完全に return null すると EmptyHero と左端の空白が同居して落ち着かない。
	const disabled = !image;

	return (
		<aside
			aria-label={tools.label}
			aria-disabled={disabled}
			className={`flex w-12 shrink-0 flex-col items-center gap-1 border-line border-r bg-surface-raised py-2 transition-opacity ${
				disabled ? "pointer-events-none opacity-40" : ""
			}`}
		>
			{TOOLS.map((tool) => {
				const Icon = tool.icon;
				const label = `${tools[tool.id]} (${tool.shortcut})`;
				const pressed = activeTool === tool.id;
				return (
					<Tooltip key={tool.id}>
						<TooltipTrigger
							render={
								<Toggle
									aria-label={label}
									className="size-10 px-0"
									onPressedChange={(next) => {
										if (next) setActiveTool(tool.id);
									}}
									pressed={pressed}
								/>
							}
						>
							<Icon strokeWidth={1.75} />
						</TooltipTrigger>
						<TooltipContent side="right">{label}</TooltipContent>
					</Tooltip>
				);
			})}

			<span aria-hidden="true" className="my-3 h-px w-6 shrink-0 bg-line" />

			{(() => {
				const CurrentIcon = STYLE_PRESET_ICONS[stylePreset];
				return (
					<Menu>
						<Tooltip>
							<TooltipTrigger
								render={
									<MenuTrigger
										render={
											<Button
												aria-label={styleLabel}
												className="size-10 data-popup-open:bg-surface-hover data-popup-open:text-fg"
												size="icon"
												variant="ghost"
											/>
										}
									/>
								}
							>
								<CurrentIcon strokeWidth={1.75} />
							</TooltipTrigger>
							<TooltipContent side="right">{styleLabel}</TooltipContent>
						</Tooltip>
						<MenuContent side="right" align="start">
							<MenuRadioGroup
								value={stylePreset}
								onValueChange={(value) =>
									setStylePreset(value as StylePresetId)
								}
							>
								{STYLE_PRESET_ORDER.map((id, i) => {
									const Icon = STYLE_PRESET_ICONS[id];
									return (
										<MenuRadioItem closeOnClick key={id} value={id}>
											<Icon strokeWidth={1.75} />
											<span className="flex-1">{tools.styles[id]}</span>
											<MenuShortcut>{i + 1}</MenuShortcut>
										</MenuRadioItem>
									);
								})}
							</MenuRadioGroup>
						</MenuContent>
					</Menu>
				);
			})()}

			<span aria-hidden="true" className="my-3 h-px w-6 shrink-0 bg-line" />

			<Popover>
				<Tooltip>
					<TooltipTrigger
						render={
							<PopoverTrigger
								render={
									<button
										type="button"
										aria-label={tools.color}
										className="size-10 shrink-0 rounded-full border-2 border-line ring-offset-2 ring-offset-surface-raised transition-shadow hover:ring-2 hover:ring-brand/40"
										style={{ backgroundColor: rectDefaults.color }}
									/>
								}
							/>
						}
					/>
					<TooltipContent side="right">{tools.color}</TooltipContent>
				</Tooltip>
				<PopoverContent side="right" align="end" className="w-56 p-3">
					<div className="flex flex-col gap-3">
						<ColorRow
							title={tools.shapeColor}
							value={rectDefaults.color}
							colors={PRESET_COLORS}
							onChange={setSharedFigureColor}
						/>
						<ColorRow
							title={tools.highlight}
							value={highlightDefaults.color}
							colors={HIGHLIGHT_PRESET_COLORS}
							onChange={setMarkerColor}
						/>
					</div>
				</PopoverContent>
			</Popover>
		</aside>
	);
}

function ColorRow({
	title,
	value,
	colors,
	onChange,
}: {
	title: string;
	value: string;
	colors: readonly string[];
	onChange: (color: string) => void;
}) {
	const { tools } = useCopy();
	return (
		<div className="flex flex-col gap-1.5">
			<span className="font-mono text-xs uppercase tracking-[0.12em] text-fg-muted">
				{title}
			</span>
			<div className="flex flex-wrap items-center gap-1.5">
				{colors.map((c) => {
					const active = c.toLowerCase() === value.toLowerCase();
					return (
						<button
							key={c}
							type="button"
							aria-label={fill(tools.colorValue, { value: c })}
							onClick={() => onChange(c)}
							className={`size-5 shrink-0 rounded-full border ring-offset-1 ring-offset-surface-overlay transition-all hover:scale-110 ${
								active ? "ring-2 ring-fg" : "border-line"
							}`}
							style={{ backgroundColor: c }}
						/>
					);
				})}
			</div>
		</div>
	);
}
