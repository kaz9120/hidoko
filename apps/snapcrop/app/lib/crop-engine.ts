/**
 * クロップ範囲を画像座標系 (px) で扱う純粋関数群。Cropper.js 撤去に伴って
 * 自前で持つ。React 非依存で、引数で受け取った rect を更新した新しい rect を返す。
 */

export type CropRect = {
	x: number;
	y: number;
	width: number;
	height: number;
};

export type ImageMetrics = {
	naturalWidth: number;
	naturalHeight: number;
};

export type ResizeHandle = "n" | "s" | "e" | "w" | "ne" | "nw" | "se" | "sw";

/** クロップ範囲の最小辺長 (px)。画像座標系。 */
export const MIN_CROP_SIZE = 50;

/** rect を画像範囲内に収め、最小サイズ制約を満たすよう調整する。 */
export function clampRect(
	rect: CropRect,
	img: ImageMetrics,
	minSize: number,
): CropRect {
	// 画像自体が minSize より小さい場合は画像サイズが上限
	const maxW = img.naturalWidth;
	const maxH = img.naturalHeight;
	const minW = Math.min(minSize, maxW);
	const minH = Math.min(minSize, maxH);
	const width = Math.max(minW, Math.min(rect.width, maxW));
	const height = Math.max(minH, Math.min(rect.height, maxH));
	const x = Math.max(0, Math.min(rect.x, maxW - width));
	const y = Math.max(0, Math.min(rect.y, maxH - height));
	return { x, y, width, height };
}

export function moveRect(
	rect: CropRect,
	delta: { dx: number; dy: number },
	img: ImageMetrics,
): CropRect {
	return clampRect(
		{ ...rect, x: rect.x + delta.dx, y: rect.y + delta.dy },
		img,
		Math.min(rect.width, rect.height),
	);
}

export function selectAllRect(img: ImageMetrics): CropRect {
	return {
		x: 0,
		y: 0,
		width: img.naturalWidth,
		height: img.naturalHeight,
	};
}

/**
 * ハンドルをドラッグした距離 (画像座標) から、新しい rect を算出する。
 * つかんでいない辺を固定したまま伸縮し、最小サイズと画像の端で止める。
 * aspectRatio があれば、止まるときも比率を保つ。
 */
export function resizeRect(
	rect: CropRect,
	handle: ResizeHandle,
	delta: { dx: number; dy: number },
	opts: {
		aspectRatio: number | null;
		img: ImageMetrics;
		minSize: number;
	},
): CropRect {
	const { aspectRatio, img, minSize } = opts;
	const hasN = handle.includes("n");
	const hasS = handle.includes("s");
	const hasE = handle.includes("e");
	const hasW = handle.includes("w");
	const right = rect.x + rect.width;
	const bottom = rect.y + rect.height;

	// 固定した辺から画像の端までの長さ。clampRect は固定する辺を知らないので、
	// ここで止めないと、左辺を左へ引きすぎたときに右辺まで動く。
	const maxWidth = hasW ? right : hasE ? img.naturalWidth - rect.x : Infinity;
	const maxHeight = hasN
		? bottom
		: hasS
			? img.naturalHeight - rect.y
			: Infinity;

	let width = rect.width + (hasE ? delta.dx : hasW ? -delta.dx : 0);
	let height = rect.height + (hasS ? delta.dy : hasN ? -delta.dy : 0);

	if (aspectRatio !== null && Number.isFinite(aspectRatio) && aspectRatio > 0) {
		// 角は、より長く引いたほうの辺で決める
		if (hasE || hasW) {
			width = hasN || hasS ? Math.max(width, height * aspectRatio) : width;
		} else {
			width = height * aspectRatio;
		}
		width = Math.max(width, minSize, minSize * aspectRatio);
		width = Math.min(
			width,
			maxWidth,
			img.naturalWidth,
			Math.min(maxHeight, img.naturalHeight) * aspectRatio,
		);
		height = width / aspectRatio;
	} else {
		width = Math.max(minSize, Math.min(width, maxWidth));
		height = Math.max(minSize, Math.min(height, maxHeight));
	}

	// 辺のハンドルで比率を保つときは、引いていない方向を中心から伸縮する
	const x = hasW
		? right - width
		: hasE
			? rect.x
			: rect.x + (rect.width - width) / 2;
	const y = hasN
		? bottom - height
		: hasS
			? rect.y
			: rect.y + (rect.height - height) / 2;

	// 中心から伸びて画像の外に出た分を戻す
	return clampRect(
		{ x, y, width, height },
		img,
		aspectRatio === null ? minSize : 0,
	);
}
