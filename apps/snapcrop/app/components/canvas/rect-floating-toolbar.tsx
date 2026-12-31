import { FloatingToolbar } from "~/components/canvas/floating-toolbar";
import { FloatingToolbarActions } from "~/components/canvas/floating-toolbar-actions";
import { ThicknessPicker } from "~/components/canvas/thickness-picker";
import type { RectAnnotation, RectThickness } from "~/lib/rect-engine";

const BAR_HEIGHTS = { sm: 1, md: 2.5, lg: 5 };

type Props = {
	rect: RectAnnotation;
	canBringForward: boolean;
	canSendBackward: boolean;
	onThicknessChange: (thickness: RectThickness) => void;
	onDuplicate: () => void;
	onBringForward: () => void;
	onSendBackward: () => void;
	onDelete: () => void;
};

/**
 * 矩形選択中のフローティングツールバー (#147 Phase 3 / 上部固定版)。
 *
 * モザイクは独立ツール化 (#146 / PR #173) されたので、ここでは outline 限定の
 * 「枠線の太さ + 共通アクション」を持つ。色は色レール集約 (#145) 済みなので
 * フローティングには含めない。質感 (clean / sketchy) はスタイルプリセット
 * (#145) で決まるためフローティングからは省く。
 */
export function RectFloatingToolbar({
	rect,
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
				value={rect.thickness}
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
