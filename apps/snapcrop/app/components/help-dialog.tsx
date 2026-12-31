import { CircleHelpIcon } from "lucide-react";
import { Fragment, useEffect, useState } from "react";
import {
	Button,
	Dialog,
	DialogContent,
	DialogHeader,
	DialogTitle,
	Kbd,
	KbdGroup,
	Tooltip,
	TooltipContent,
	TooltipTrigger,
} from "takibi-design-system";
import type { Copy } from "~/copy";
import { isInputTarget } from "~/lib/input-target";
import { useCopy } from "~/lib/locale";
import { isApplePlatform } from "~/lib/platform";

/**
 * 実装済みショートカットの一覧。実体は各 hooks にある:
 *   - ⌘C        → use-copy-shortcut.ts
 *   - ⌘V        → use-clipboard-paste.ts (paste イベント)
 *   - ⌘A        → use-select-all-shortcut.ts
 *   - ⌘Z / ⌘⇧Z → site-header.tsx
 *   - ⌘D        → use-duplicate-shortcut.ts
 *   - ] / [     → use-z-order-shortcuts.ts (⌘ 付きで最前面 / 最背面)
 *   - ⌘0 / ⌘1  → use-canvas-shortcuts.ts
 *   - Space pan → components/canvas/viewport.tsx
 *   - ⇧ ドラッグ → lib/constrain.ts (各 engine hook が適用)
 *   - ⌥ ドラッグ → components/canvas/annotation-interaction-layer.tsx
 *   - A / T / H → use-arrow-shortcuts.ts / use-text-shortcuts.ts /
 *                 use-highlight-shortcuts.ts
 *   - それ以外   → use-rect-shortcuts.ts
 * ショートカットを追加・変更したら、この一覧も一緒に更新すること。
 */
const sections = (copy: Copy): [string, [string, string[]][]][] => {
	const { shortcuts, open, header, save, tools, selection } = copy;
	return [
		[
			shortcuts.image,
			[
				[open.paste, ["⌘", "V"]],
				[save.copy, ["⌘", "C"]],
				[header.undo, ["⌘", "Z"]],
				[header.redo, ["⌘", "⇧", "Z"]],
				[shortcuts.cropAll, ["⌘", "A"]],
			],
		],
		[
			shortcuts.view,
			[
				[header.zoomFit, ["⌘", "0"]],
				[shortcuts.actualSize, ["⌘", "1"]],
				[shortcuts.pan, ["Space", shortcuts.drag]],
			],
		],
		[
			shortcuts.tools,
			[
				[tools.crop, ["V"]],
				[tools.rect, ["R"]],
				[tools.arrow, ["A"]],
				[tools.text, ["T"]],
				[tools.highlight, ["H"]],
				[tools.mosaic, ["M"]],
				[shortcuts.style, ["1–4"]],
			],
		],
		[
			shortcuts.shapes,
			[
				[shortcuts.constrain, ["⇧", shortcuts.drag]],
				[shortcuts.cancel, ["Esc"]],
				[selection.delete, ["⌫"]],
				[selection.duplicate, ["⌘", "D"]],
				[shortcuts.duplicateDrag, ["⌥", shortcuts.drag]],
				[selection.forward, ["]"]],
				[selection.backward, ["["]],
				[shortcuts.toFront, ["⌘", "]"]],
				[shortcuts.toBack, ["⌘", "["]],
				[shortcuts.move, ["↑↓←→"]],
				[shortcuts.moveMore, ["⇧", "↑↓←→"]],
				[shortcuts.resize, ["⌥", "↑↓←→"]],
			],
		],
	];
};

/**
 * ヘッダ右クラスタのヘルプボタンと、それが開くショートカット一覧ダイアログ。
 * `?` キーでも開ける (use-rect-shortcuts.ts の先例に揃え、入力欄フォーカス中と
 * IME 入力中は反応しない)。閲覧専用で編集状態を持たないので、外タップ / Esc で
 * そのまま閉じてよい。
 */
export function HelpDialog() {
	const [open, setOpen] = useState(false);
	const [mounted, setMounted] = useState(false);
	const copy = useCopy();

	useEffect(() => {
		setMounted(true);
	}, []);

	// hydration 前は ⌘ 表記固定（empty-hero と同じ理由）。mounted 後に
	// OS 判定で出し分けて、Windows / Linux なら Ctrl に置換する。
	const apple = mounted ? isApplePlatform() : true;
	const cmdLabel = apple ? "⌘" : "Ctrl";

	useEffect(() => {
		const handler = (event: KeyboardEvent) => {
			if (event.key !== "?") return;
			if (event.isComposing || event.keyCode === 229) return;
			if (event.metaKey || event.ctrlKey || event.altKey) return;
			if (isInputTarget(event.target)) return;
			event.preventDefault();
			setOpen(true);
		};
		document.addEventListener("keydown", handler);
		return () => document.removeEventListener("keydown", handler);
	}, []);

	return (
		<>
			<Tooltip>
				<TooltipTrigger
					render={
						<Button
							aria-label={`${copy.shortcuts.title} (?)`}
							onClick={() => setOpen(true)}
							size="icon"
							variant="ghost"
						/>
					}
				>
					<CircleHelpIcon strokeWidth={1.75} />
				</TooltipTrigger>
				<TooltipContent>{copy.shortcuts.title} (?)</TooltipContent>
			</Tooltip>

			<Dialog onOpenChange={setOpen} open={open}>
				<DialogContent className="max-h-[85dvh] max-w-xl overflow-y-auto">
					<DialogHeader>
						<DialogTitle>{copy.shortcuts.title}</DialogTitle>
					</DialogHeader>

					<div className="flex flex-col gap-4">
						{sections(copy).map(([heading, shortcuts]) => (
							<section key={heading}>
								<h3 className="mb-1.5 font-mono text-[11px] text-fg-muted tracking-[0.08em] uppercase">
									{heading}
								</h3>
								<dl className="flex flex-col">
									{shortcuts.map(([name, keys]) => (
										<div
											className="flex items-center justify-between gap-4 py-1"
											key={name}
										>
											<dt className="text-fg text-sm">{name}</dt>
											<dd>
												<KbdGroup>
													{keys.map((key, index) => (
														<Fragment key={key}>
															{index > 0 && (
																<span
																	aria-hidden="true"
																	className="text-fg-muted text-xs"
																>
																	+
																</span>
															)}
															<Kbd>{key === "⌘" ? cmdLabel : key}</Kbd>
														</Fragment>
													))}
												</KbdGroup>
											</dd>
										</div>
									))}
								</dl>
							</section>
						))}
					</div>
				</DialogContent>
			</Dialog>
		</>
	);
}
