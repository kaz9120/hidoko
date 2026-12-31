import { CropIcon, Maximize2Icon } from "lucide-react";
import { Button, Kbd } from "takibi-design-system";
import { FloatingToolbar } from "~/components/canvas/floating-toolbar";
import type { CropRect } from "~/lib/crop-engine";
import { useCopy } from "~/lib/locale";

type Props = {
	/** 確定済みのクロップ範囲。寸法の表示に使う。 */
	crop: CropRect;
	/** 枠の編集を再開する。 */
	onEdit: () => void;
	/** クロップを解除して画像全体に戻す。 */
	onReset: () => void;
};

/**
 * クロップ確定後のバー。キャンバスは切り取り後に切り替わっていて枠が出ない
 * ので、ここが「まだやり直せる」ことを示す唯一の手掛かりになる。
 *
 * 元画像は捨てていないので、範囲を調整すれば枠を広げ直せる。全体に戻す操作も
 * 並べて、切り取りが行き止まりでないことを見えるようにする。
 */
export function CropCommittedToolbar({ crop, onEdit, onReset }: Props) {
	const { crop: copy } = useCopy();
	return (
		<FloatingToolbar>
			<span className="px-1 font-mono text-fg-muted text-xs">
				{Math.round(crop.width)} × {Math.round(crop.height)}
			</span>
			<span aria-hidden="true" className="mx-1 h-4 w-px shrink-0 bg-line" />
			<Button onClick={onEdit} size="sm" variant="secondary">
				<CropIcon strokeWidth={1.75} />
				{copy.adjust}
				<Kbd>V</Kbd>
			</Button>
			<Button onClick={onReset} size="sm" variant="ghost">
				<Maximize2Icon strokeWidth={1.75} />
				{copy.reset}
			</Button>
		</FloatingToolbar>
	);
}
