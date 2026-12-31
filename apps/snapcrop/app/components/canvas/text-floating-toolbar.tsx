import {
	AlignCenterIcon,
	AlignLeftIcon,
	AlignRightIcon,
	BoldIcon,
	ItalicIcon,
} from "lucide-react";
import { Toggle, ToggleGroup, ToggleGroupItem } from "takibi-design-system";
import { FloatingToolbar } from "~/components/canvas/floating-toolbar";
import { FloatingToolbarActions } from "~/components/canvas/floating-toolbar-actions";
import { useCopy } from "~/lib/locale";
import type { TextAlign, TextAnnotation } from "~/lib/text-engine";

const ALIGN_OPTIONS: ReadonlyArray<{
	id: TextAlign;
	icon: typeof AlignLeftIcon;
}> = [
	{ id: "left", icon: AlignLeftIcon },
	{ id: "center", icon: AlignCenterIcon },
	{ id: "right", icon: AlignRightIcon },
];

type Props = {
	text: TextAnnotation;
	canBringForward: boolean;
	canSendBackward: boolean;
	onAlignChange: (align: TextAlign) => void;
	onBoldToggle: (bold: boolean) => void;
	onItalicToggle: (italic: boolean) => void;
	onDuplicate: () => void;
	onBringForward: () => void;
	onSendBackward: () => void;
	onDelete: () => void;
};

/**
 * テキスト選択中のフローティングツールバー (#147 Phase 3 / 上部固定版)。
 * 「寄せ + 太字 / 斜体 + 共通アクション」を持つ。色は色レール集約 (#145) 済み。
 * 確定仕様だとサイズも入る予定だが、まずは寄せ・太字・斜体で運用し、サイズ
 * 等の追加は後続 PR で行う。
 */
export function TextFloatingToolbar({
	text,
	canBringForward,
	canSendBackward,
	onAlignChange,
	onBoldToggle,
	onItalicToggle,
	onDuplicate,
	onBringForward,
	onSendBackward,
	onDelete,
}: Props) {
	const { selection } = useCopy();
	return (
		<FloatingToolbar>
			<ToggleGroup
				aria-label={selection.align}
				onValueChange={(next) => {
					const value = next[0];
					if (value) onAlignChange(value as TextAlign);
				}}
				size="sm"
				value={[text.align]}
				variant="outline"
			>
				{ALIGN_OPTIONS.map((opt) => {
					const Icon = opt.icon;
					return (
						<ToggleGroupItem
							aria-label={selection[opt.id]}
							key={opt.id}
							title={selection[opt.id]}
							value={opt.id}
						>
							<Icon strokeWidth={1.75} />
						</ToggleGroupItem>
					);
				})}
			</ToggleGroup>

			<Toggle
				aria-label={selection.bold}
				onPressedChange={onBoldToggle}
				pressed={text.bold}
				size="sm"
				variant="outline"
			>
				<BoldIcon strokeWidth={1.75} />
			</Toggle>
			<Toggle
				aria-label={selection.italic}
				onPressedChange={onItalicToggle}
				pressed={text.italic}
				size="sm"
				variant="outline"
			>
				<ItalicIcon strokeWidth={1.75} />
			</Toggle>

			<FloatingToolbarActions
				canBringForward={canBringForward}
				canSendBackward={canSendBackward}
				onBringForward={onBringForward}
				onDelete={onDelete}
				onDuplicate={onDuplicate}
				onSendBackward={onSendBackward}
			/>
		</FloatingToolbar>
	);
}
