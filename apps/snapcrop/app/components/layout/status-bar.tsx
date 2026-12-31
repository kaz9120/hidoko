import {
	type CropData,
	type LoadedImage,
	useSnapcrop,
} from "~/contexts/snapcrop-context";
import { formatBytes, formatMimeType } from "~/lib/format";
import { useCopy } from "~/lib/locale";

/**
 * 画面下端 24px のステータスバー。ファイル名・元画像サイズ・形式・容量と、
 * 書き出す画像の寸法と推定容量を横一列に表示する。
 */
export function StatusBar() {
	const { image, cropData } = useSnapcrop();
	return <StatusBarView cropData={cropData} image={image} />;
}

/**
 * StatusBar の表示部。context から切り離した純粋な props 描画で、
 * Storybook から画像ロード後の状態を直接組み立てられるようにしている。
 */
export function StatusBarView({
	image,
	cropData,
}: {
	image: LoadedImage | null;
	cropData: CropData | null;
}) {
	const { canvas } = useCopy();
	// 画像未ロード時はバー自体を非表示にする。empty-hero がロゴ・コピー・
	// ショートカット案内を持っているので、ここで情報を反復する必要はない。
	if (!image) {
		return null;
	}

	const dims = `${image.width} × ${image.height}`;
	const cropDims = cropData
		? `${Math.round(cropData.width)} × ${Math.round(cropData.height)}`
		: "—";
	const estimatedBytes = estimateOutputBytes(image, cropData);

	return (
		<footer className="flex h-6 shrink-0 items-center gap-3 border-line whitespace-nowrap border-t bg-surface-raised/50 px-3 font-mono text-[11px] text-fg-muted">
			<span
				className="max-w-[200px] truncate text-fg/80"
				title={image.fileName}
			>
				{image.fileName}
			</span>
			{/* スマホの幅では、ファイル名と出力だけにする */}
			<span className="flex gap-3 max-sm:hidden">
				<Sep />
				<span className="text-fg/80">{dims}</span>
				<Sep />
				<span>
					{formatMimeType(image.format)} · {formatBytes(image.fileSize)}
				</span>
			</span>
			<span className="ml-auto" />
			<span>
				{canvas.output} <span className="text-fg/80">{cropDims}</span>
				{estimatedBytes !== null && (
					<span> · ~{formatBytes(estimatedBytes)}</span>
				)}
			</span>
		</footer>
	);
}

/**
 * 選択範囲を書き出したときの容量の概算。元画像の bytes/pixel に選択面積を
 * 掛けるだけの近似で、再エンコードは走らせない (選択ドラッグの毎フレーム
 * 更新に追従させるため)。元画像の容量が取れないときは null。
 */
function estimateOutputBytes(
	image: LoadedImage,
	cropData: CropData | null,
): number | null {
	if (!cropData) {
		return null;
	}
	const sourcePixels = image.width * image.height;
	if (sourcePixels <= 0 || image.fileSize <= 0) {
		return null;
	}
	const ratio = (cropData.width * cropData.height) / sourcePixels;
	return Math.max(0, Math.round(image.fileSize * ratio));
}

function Sep() {
	return (
		<span aria-hidden="true" className="text-fg-subtle">
			·
		</span>
	);
}
