// リンクの画像を作るのに要る分だけの、PNG の読み書き。
// 読めるのは scripts/draw-og.ts が作ったもの（1 画素 1 バイト、フィルターなし）だけ。

const SIGNATURE = [137, 80, 78, 71, 13, 10, 26, 10];

export interface Bitmap {
	width: number;
	height: number;
	/** 1 画素 1 バイト。palette があればその番号、なければ明るさ */
	pixels: Uint8Array;
	/** 赤、緑、青の順に並べた色 */
	palette?: Uint8Array;
}

const pipe = async (data: Uint8Array<ArrayBuffer>, stream: TransformStream) =>
	new Uint8Array(
		await new Response(
			new Blob([data]).stream().pipeThrough(stream),
		).arrayBuffer(),
	);

const CRC_TABLE = Uint32Array.from({ length: 256 }, (_, n) => {
	let c = n;
	for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
	return c;
});

function crc32(data: Uint8Array): number {
	let c = 0xffffffff;
	for (const byte of data) c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8);
	return (c ^ 0xffffffff) >>> 0;
}

export async function decodePng(data: Uint8Array): Promise<Bitmap> {
	const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
	let width = 0;
	let height = 0;
	let palette: Uint8Array | undefined;
	const parts: Uint8Array<ArrayBuffer>[] = [];
	for (let at = SIGNATURE.length; at < data.length; ) {
		const size = view.getUint32(at);
		const type = String.fromCharCode(...data.subarray(at + 4, at + 8));
		const body = data.slice(at + 8, at + 8 + size);
		if (type === "IHDR") {
			width = view.getUint32(at + 8);
			height = view.getUint32(at + 12);
			if (body[8] !== 8 || (body[9] !== 0 && body[9] !== 3) || body[12] !== 0) {
				throw new Error("読めない形の PNG");
			}
		} else if (type === "PLTE") palette = body;
		else if (type === "IDAT") parts.push(body);
		at += size + 12;
	}
	const raw = await pipe(
		new Uint8Array(await new Blob(parts).arrayBuffer()),
		new DecompressionStream("deflate"),
	);
	const pixels = new Uint8Array(width * height);
	for (let y = 0; y < height; y++) {
		const from = y * (width + 1);
		if (raw[from] !== 0) throw new Error("フィルターのある PNG");
		pixels.set(raw.subarray(from + 1, from + 1 + width), y * width);
	}
	return { width, height, pixels, palette };
}

function chunk(type: string, body: Uint8Array): Uint8Array<ArrayBuffer> {
	const out = new Uint8Array(body.length + 12);
	const view = new DataView(out.buffer);
	view.setUint32(0, body.length);
	for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
	out.set(body, 8);
	view.setUint32(8 + body.length, crc32(out.subarray(4, 8 + body.length)));
	return out;
}

export async function encodePng(bitmap: Bitmap): Promise<Blob> {
	const { width, height, pixels, palette } = bitmap;
	const raw = new Uint8Array((width + 1) * height);
	for (let y = 0; y < height; y++) {
		raw.set(pixels.subarray(y * width, (y + 1) * width), y * (width + 1) + 1);
	}
	const header = new Uint8Array(13);
	const view = new DataView(header.buffer);
	view.setUint32(0, width);
	view.setUint32(4, height);
	header[8] = 8;
	header[9] = palette ? 3 : 0;
	return new Blob(
		[
			new Uint8Array(SIGNATURE),
			chunk("IHDR", header),
			...(palette ? [chunk("PLTE", palette)] : []),
			chunk("IDAT", await pipe(raw, new CompressionStream("deflate"))),
			chunk("IEND", new Uint8Array()),
		],
		{ type: "image/png" },
	);
}
