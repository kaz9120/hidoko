import { FloatingToolbar } from "~/components/canvas/floating-toolbar";
import { FloatingToolbarActions } from "~/components/canvas/floating-toolbar-actions";
import { ThicknessPicker } from "~/components/canvas/thickness-picker";
import type { ArrowAnnotation, ArrowThickness } from "~/lib/arrow-engine";

const BAR_HEIGHTS = { sm: 1.5, md: 3, lg: 6 };

type Props = {
	arrow: ArrowAnnotation;
	canBringForward: boolean;
	canSendBackward: boolean;
	onThicknessChange: (thickness: ArrowThickness) => void;
	onDuplicate: () => void;
	onBringForward: () => void;
	onSendBackward: () => void;
	onDelete: () => void;
};

/**
 * 矢印選択中のフローティングツールバー (#147 Phase 3 / 上部固定版)。
 * 「太さ + 共通アクション (複製・z 順・削除)」を持つ。確定仕様だと矢印は
 * 「始点 / 終点キャップ + 削除」が本来の中身で、太さはスタイルプリセットで
 * 決まるため出ない予定。次の整理 PR で揃える。
 */
export function ArrowFloatingToolbar({
	arrow,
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
				value={arrow.thickness}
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
