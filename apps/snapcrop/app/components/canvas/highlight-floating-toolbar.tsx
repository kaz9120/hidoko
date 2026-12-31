import { FloatingToolbar } from "~/components/canvas/floating-toolbar";
import { FloatingToolbarActions } from "~/components/canvas/floating-toolbar-actions";
import { ThicknessPicker } from "~/components/canvas/thickness-picker";
import type {
	HighlightAnnotation,
	HighlightThickness,
} from "~/lib/highlight-engine";

const BAR_HEIGHTS = { sm: 3, md: 5, lg: 8 };

type Props = {
	highlight: HighlightAnnotation;
	canBringForward: boolean;
	canSendBackward: boolean;
	onThicknessChange: (thickness: HighlightThickness) => void;
	onDuplicate: () => void;
	onBringForward: () => void;
	onSendBackward: () => void;
	onDelete: () => void;
};

/**
 * マーカー選択中のフローティングツールバー (#147 Phase 3 / 上部固定版)。
 * 「帯の太さ + 共通アクション」を持つ。色は色レール集約 (#145) 済み、
 * 質感 (clean / sketchy) はスタイルプリセット (#145) で決まるためフローティング
 * からは省く。
 */
export function HighlightFloatingToolbar({
	highlight,
	canBringForward,
	canSendBackward,
	onThicknessChange,
	onDuplicate,
	onBringForward,
	onSendBackward,
	onDelete,
}: Props) {
	return (
		<FloatingToolbar>
			<ThicknessPicker
				barHeights={BAR_HEIGHTS}
				onChange={onThicknessChange}
				value={highlight.thickness}
			/>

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
