const SIZE = 256;

/**
 * 写真の中央を正方形に切り抜き、小さな JPEG にする。描き直すので、撮影場所などの
 * 付随する情報は残らない。
 */
export async function squareJpeg(file: Blob): Promise<Blob> {
	const image = await createImageBitmap(file);
	const side = Math.min(image.width, image.height);
	const canvas = document.createElement("canvas");
	canvas.width = SIZE;
	canvas.height = SIZE;
	const context = canvas.getContext("2d");
	if (!context) throw new Error("canvas is not available");
	context.imageSmoothingQuality = "high";
	// JPEG は透明を持てないので、下地を白にする。
	context.fillStyle = "#fff";
	context.fillRect(0, 0, SIZE, SIZE);
	context.drawImage(
		image,
		(image.width - side) / 2,
		(image.height - side) / 2,
		side,
		side,
		0,
		0,
		SIZE,
		SIZE,
	);
	image.close();
	return new Promise((resolve, reject) =>
		canvas.toBlob(
			(blob) => (blob ? resolve(blob) : reject(new Error("toBlob failed"))),
			"image/jpeg",
			0.88,
		),
	);
}
