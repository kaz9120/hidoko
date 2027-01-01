import { dot, groundRadius, HEADER, type Palette, rgba, seeded } from "./night";

/** 葉の点の間隔。焚き火より細かくして、奥にあるように見せる */
const GAP = 6;

/** ジャンルの木を置くところ。真ん中は焚き火のために空ける。並びは GENRE_IDS と同じ */
const TREES: { x: number; isFar?: boolean }[] = [
	{ x: 0.15 },
	{ x: 0.86 },
	{ x: 0.27, isFar: true },
	{ x: 0.74, isFar: true },
	{ x: 0.95, isFar: true },
	{ x: 0.06, isFar: true },
	{ x: 0.64, isFar: true },
	{ x: 0.36, isFar: true },
	{ x: 0.02 },
	{ x: 0.99 },
	{ x: 0.5, isFar: true },
];

/**
 * 昼の木立。1 つのジャンルが 1 本の木で、解いた問題が増えるほど大きく茂る。
 * まだ解いていないジャンルも、小さな苗木として立っている。
 */
export function drawGrove(
	c: CanvasRenderingContext2D,
	palette: Palette,
	genres: readonly { covered: number; total: number }[],
	width: number,
	horizon: number,
) {
	const span = Math.min(width, 960);
	const left = (width - span) / 2;
	// 低い画面では、上の見出しにかからない高さまで縮める
	const tallest = Math.min(150, (horizon - HEADER) * 0.8);
	const order = genres
		.map((genre, g) => ({ ...genre, g, ...TREES[g] }))
		.sort((a, b) => Number(!!b.isFar) - Number(!!a.isFar));
	for (const { covered, total, g, x, isFar } of order) {
		if (x === undefined) continue;
		const grown = Math.sqrt(covered / Math.max(1, total));
		const height =
			tallest *
			(isFar ? 0.68 : 1) *
			(0.28 + 0.72 * grown) *
			(0.88 + 0.24 * seeded(g + 3));
		drawTree(
			c,
			palette,
			left + x * span,
			horizon + 6,
			height,
			g,
			isFar ? 0.3 : 0.5,
		);
	}
}

/** 木の立つ地面の線。両端は背景に溶かす。丘の形は drawGround と同じ */
export function drawHorizon(
	c: CanvasRenderingContext2D,
	palette: Palette,
	y: number,
	width: number,
) {
	const reach = Math.min(width / 2, 560);
	const fade = c.createLinearGradient(
		width / 2 - reach,
		0,
		width / 2 + reach,
		0,
	);
	fade.addColorStop(0, rgba(palette.leaf, 0));
	fade.addColorStop(0.2, rgba(palette.leaf, 0.45));
	fade.addColorStop(0.8, rgba(palette.leaf, 0.45));
	fade.addColorStop(1, rgba(palette.leaf, 0));
	c.strokeStyle = fade;
	c.lineWidth = 1.5;
	c.beginPath();
	c.ellipse(
		width / 2,
		y + 59,
		groundRadius(width),
		60,
		0,
		Math.PI,
		Math.PI * 2,
	);
	c.stroke();
}

function drawTree(
	c: CanvasRenderingContext2D,
	palette: Palette,
	x: number,
	base: number,
	height: number,
	seed: number,
	strength: number,
) {
	const ry = height * 0.36;
	const rx = ry * (0.72 + 0.2 * seeded(seed + 8));
	const cy = base - height + ry;
	c.globalAlpha = strength;
	c.strokeStyle = palette.wood;
	c.lineWidth = Math.max(1.5, height / 40);
	c.beginPath();
	c.moveTo(x, base);
	c.lineTo(x, cy);
	c.stroke();
	c.globalAlpha = 1;
	c.fillStyle = rgba(palette.leaf, strength);
	const cols = Math.ceil(rx / GAP);
	const rows = Math.ceil(ry / GAP);
	for (let row = -rows; row <= rows; row++) {
		for (let col = -cols; col <= cols; col++) {
			const shift = row % 2 ? GAP / 2 : 0;
			const dx = (col * GAP + shift) / rx;
			const dy = (row * GAP) / ry;
			// 縁ほど葉をまばらに、小さくする
			const inside =
				1 -
				Math.hypot(dx, dy) +
				(seeded(seed * 31 + row * 7.3 + col) - 0.5) * 0.3;
			if (inside <= 0) continue;
			dot(
				c,
				x + dx * rx,
				cy + dy * ry,
				GAP * (0.2 + 0.26 * Math.min(1, inside * 2)),
			);
		}
	}
}
