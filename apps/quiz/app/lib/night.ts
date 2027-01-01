/**
 * 焚き火と星空を canvas に描く。点の集まりで描くのは、Takibi のロゴと同じ見せ方にするため。
 * 時刻 t（秒）だけで形が決まるので、同じ t なら同じ絵になる。
 */

type Rgb = readonly [number, number, number];

export interface Palette {
	/** 昼は星を出さず、木立を描く */
	isDay: boolean;
	leaf: Rgb;
	/** 炎の色。0 が縁、最後が芯 */
	fire: string[];
	surface: string;
	ember: Rgb;
	/** 星の線と、強く光る星 */
	star: Rgb;
	starCore: Rgb;
	dust: string;
	dim: string;
	wood: string;
}

const FIRE_STEPS = 32;

const DARK_FIRE = [
	"--ember-900",
	"--ember-700",
	"--ember-500",
	"--ember-400",
	"--ember-300",
	"--ember-200",
	"--ink-900",
];
/** 昼は、紙に刷った網点のように、芯ほど濃くする */
const LIGHT_FIRE = [
	"--ember-200",
	"--ember-300",
	"--ember-400",
	"--ember-500",
	"--ember-600",
];

const parse = (hex: string): Rgb => {
	const n = Number.parseInt(hex.replace("#", ""), 16);
	return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const mix = (from: Rgb, to: Rgb, k: number): Rgb => [
	Math.round(from[0] + (to[0] - from[0]) * k),
	Math.round(from[1] + (to[1] - from[1]) * k),
	Math.round(from[2] + (to[2] - from[2]) * k),
];
export const rgba = ([r, g, b]: Rgb, a: number) => `rgba(${r},${g},${b},${a})`;

/** 今の夜と昼に合わせて、Takibi の色を読む */
export function readPalette(): Palette {
	const style = getComputedStyle(document.documentElement);
	const get = (name: string) => style.getPropertyValue(name).trim();
	const isLight = document.documentElement.dataset.theme === "light";
	const stops = (isLight ? LIGHT_FIRE : DARK_FIRE).map((n) => parse(get(n)));
	return {
		isDay: isLight,
		leaf: parse(get("--moss")),
		fire: Array.from({ length: FIRE_STEPS }, (_, i) => {
			const at = (i / (FIRE_STEPS - 1)) * (stops.length - 1);
			return rgba(mix(stops[Math.floor(at)], stops[Math.ceil(at)], at % 1), 1);
		}),
		surface: get("--color-surface"),
		ember: parse(get("--ember-400")),
		star: parse(get(isLight ? "--ember-500" : "--ember-300")),
		starCore: parse(get(isLight ? "--ember-600" : "--ember-100")),
		dust: get(isLight ? "--ink-400" : "--ink-900"),
		dim: get(isLight ? "--ink-600" : "--ink-500"),
		// ember だけでは赤く見えるので、夜は ink を混ぜて木の茶色にする
		wood: isLight
			? get("--ink-400")
			: rgba(mix(parse(get("--ember-900")), parse(get("--ink-400")), 0.45), 1),
	};
}

/** 番号ごとに決まる、0 以上 1 未満の数 */
export const seeded = (n: number) => {
	const s = Math.sin(n * 127.1) * 43758.5453;
	return s - Math.floor(s);
};

/** なめらかに変わる乱れ */
function noise(x: number, y: number) {
	const i = Math.floor(x);
	const j = Math.floor(y);
	const ease = (v: number) => v * v * (3 - 2 * v);
	const u = ease(x - i);
	const v = ease(y - j);
	const at = (a: number, b: number) => seeded(a * 1.7 + b * 57.3);
	return (
		(at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) +
		(at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v
	);
}

export function dot(
	c: CanvasRenderingContext2D,
	x: number,
	y: number,
	r: number,
) {
	c.beginPath();
	c.arc(x, y, r, 0, Math.PI * 2);
	c.fill();
}

export interface FireShape {
	/** 根元の中心 */
	x: number;
	y: number;
	/** 片側の幅と高さ */
	width: number;
	height: number;
}

/** 点の間隔 */
const GAP = 9;

export function drawFire(
	c: CanvasRenderingContext2D,
	palette: Palette,
	{ x: cx, y: by, width, height }: FireShape,
	t: number,
) {
	if (height < GAP) return;
	// 点は数百あるので、色ごとに 1 つの形にまとめて塗る
	const paths = palette.fire.map(() => new Path2D());
	const cols = Math.ceil(width / GAP);
	const rows = Math.ceil((height * 1.15) / GAP);
	for (let row = 0; row < rows; row++) {
		const y = (row * GAP) / height;
		const sway = (noise(y * 2.2 - t * 1.1, 3) - 0.5) * 0.75 * y;
		// 根元が太く、先が細い炎の輪郭
		const outline =
			Math.max(0, 1 - y) ** 0.62 *
			(0.42 + 0.62 * Math.sin(Math.min(1, y * 2.6 + 0.32) * Math.PI * 0.62));
		for (let col = -cols; col <= cols; col++) {
			const x = (col * GAP) / width;
			const flicker =
				noise(x * 3.2 + 9, y * 3.6 - t * 2.1) * 0.62 +
				noise(x * 7, y * 7.5 - t * 3.4) * 0.3;
			const heat =
				(1 - Math.abs(x - sway) / Math.max(0.02, outline)) * 1.12 -
				y * 0.5 +
				(flicker - 0.45) * 0.95 -
				Math.max(0, Math.abs(x) - 0.62) * 1.7 * (1 - y * 0.5);
			if (heat <= 0.02) continue;
			const v = Math.min(1, heat);
			const px = cx + col * GAP;
			const py = by - row * GAP;
			const r = GAP * (0.1 + 0.36 * Math.min(1, v * 1.25));
			const path = paths[Math.round(v * (FIRE_STEPS - 1))];
			path.moveTo(px + r, py);
			path.arc(px, py, r, 0, Math.PI * 2);
		}
	}
	for (const [i, path] of paths.entries()) {
		c.fillStyle = palette.fire[i];
		c.fill(path);
	}
}

/** 炎から上がる火の粉 */
export function drawSparks(
	c: CanvasRenderingContext2D,
	palette: Palette,
	{ x: cx, y: by, width, height }: FireShape,
	count: number,
	t: number,
) {
	for (let i = 0; i < count; i++) {
		const life = 3.5 + seeded(i + 2) * 4;
		const k = ((t + seeded(i) * life * 3) % life) / life;
		c.globalAlpha = Math.min(1, k * 8) * (1 - k);
		c.fillStyle = palette.fire[Math.round((0.8 - k * 0.5) * (FIRE_STEPS - 1))];
		dot(
			c,
			cx +
				(seeded(i + 5) - 0.5) * width * (0.35 + k) +
				Math.sin(k * 7 + i) * 14,
			by - k * height,
			1.1 + seeded(i + 9) * 1.5,
		);
	}
	c.globalAlpha = 1;
}

export function drawGlow(
	c: CanvasRenderingContext2D,
	palette: Palette,
	x: number,
	y: number,
	radius: number,
	strength: number,
) {
	const g = c.createRadialGradient(x, y, 0, x, y, radius);
	g.addColorStop(0, rgba(palette.ember, strength));
	g.addColorStop(0.45, rgba(palette.ember, strength * 0.28));
	g.addColorStop(1, rgba(palette.ember, 0));
	c.fillStyle = g;
	c.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}

/** 組んだ薪。まだ火のないときも、ここにある */
export function drawLogs(
	c: CanvasRenderingContext2D,
	palette: Palette,
	x: number,
	y: number,
	lit: number,
) {
	for (const angle of [0.16, -0.16]) {
		c.save();
		c.translate(x, y);
		c.rotate(angle);
		c.fillStyle = palette.wood;
		c.beginPath();
		c.roundRect(-78, -8, 156, 16, 8);
		c.fill();
		c.fillStyle = rgba(palette.ember, 0.2 + 0.45 * lit);
		c.beginPath();
		c.roundRect(-58, -8, 116, 3, 2);
		c.fill();
		c.restore();
	}
}

/** 地面の丘の、横の半径 */
export const groundRadius = (width: number) => Math.max(420, width * 0.75);

/** 地面の丘。頂が (x, y) に来る */
export function drawGround(
	c: CanvasRenderingContext2D,
	palette: Palette,
	x: number,
	y: number,
	width: number,
	height: number,
) {
	const rx = groundRadius(width);
	c.fillStyle = palette.surface;
	c.beginPath();
	c.ellipse(x, y + 60, rx, 60, 0, 0, Math.PI * 2);
	c.fill();
	c.fillRect(0, y + 60, width, Math.max(0, height - y - 60));
}

/** 光る星。夜は芯のまわりに、うすくにじむ光を重ねる */
export function drawStar(
	c: CanvasRenderingContext2D,
	palette: Palette,
	x: number,
	y: number,
	r: number,
) {
	if (!palette.isDay) {
		const g = c.createRadialGradient(x, y, 0, x, y, r * 4);
		g.addColorStop(0, rgba(palette.star, 0.32));
		g.addColorStop(1, rgba(palette.star, 0));
		c.fillStyle = g;
		c.fillRect(x - r * 4, y - r * 4, r * 8, r * 8);
	}
	c.fillStyle = rgba(palette.starCore, 1);
	dot(c, x, y, r);
}

export function drawLine(
	c: CanvasRenderingContext2D,
	palette: Palette,
	points: readonly (readonly [number, number])[],
	strength: number,
) {
	c.strokeStyle = rgba(palette.star, strength);
	c.lineWidth = 1;
	c.beginPath();
	for (const [i, [x, y]] of points.entries()) {
		if (i === 0) c.moveTo(x, y);
		else c.lineTo(x, y);
	}
	c.stroke();
}

/** 空の全体に散る、暗い星 */
export function drawDust(
	c: CanvasRenderingContext2D,
	palette: Palette,
	width: number,
	height: number,
) {
	c.fillStyle = palette.dim;
	const count = Math.min(700, Math.round((width * height) / 1500));
	for (let i = 0; i < count; i++) {
		c.globalAlpha = 0.15 + 0.3 * seeded(i * 3);
		dot(
			c,
			seeded(i + 0.5) * width,
			seeded(i + 77.5) * height,
			0.5 + seeded(i + 5) * 0.6,
		);
	}
	c.globalAlpha = 1;
}

/** ジャンルの星座を置くところ。横と縦を 0〜1 で表す。並びは GENRE_IDS と同じ */
const PLACES: [x: number, y: number][] = [
	[0.2, 0.2],
	[0.82, 0.24],
	[0.77, 0.79],
	[0.64, 0.42],
	[0.5, 0.71],
	[0.3, 0.49],
	[0.14, 0.73],
	[0.88, 0.53],
	[0.5, 0.13],
	[0.27, 0.92],
	[0.94, 0.9],
];

/** 画面の上の見出しに、星が重ならないように空ける高さ */
export const HEADER = 56;

/**
 * 解いた問題の 1 問が 1 つの星になる。進んだジャンルほど、星座の星が増える。
 * まだ解いていないジャンルも、これから埋まる形を暗い線で見せる。
 */
export function drawConstellations(
	c: CanvasRenderingContext2D,
	palette: Palette,
	genres: readonly { covered: number; total: number }[],
	width: number,
	height: number,
) {
	// 広い画面で散らばりすぎないように、焚き火の上へ寄せる
	const span = Math.min(width, 960);
	const left = (width - span) / 2;
	const top = HEADER * 0.6;
	const spreadX = Math.min(1.7, Math.max(1, span / 480));
	// 低い画面では、星座どうしが重ならないように縦に縮める
	const spreadY = Math.min(1.5, Math.max(0.55, (height - top) / 400));
	for (const [g, { covered, total }] of genres.entries()) {
		if (!PLACES[g]) continue;
		const x0 = left + PLACES[g][0] * span;
		const y0 = top + PLACES[g][1] * (height - top);
		for (let i = 0; i < covered; i++) {
			const angle = seeded(g * 311 + i) * Math.PI * 2;
			const r = seeded(g * 97 + i * 3) ** 0.75 * 70;
			const y = y0 + Math.sin(angle) * r * 0.78 * spreadY;
			c.globalAlpha =
				(0.15 + 0.35 * seeded(i * 2.1 + g)) * (y < HEADER ? 0.35 : 1);
			c.fillStyle =
				seeded(i + g * 9) < 0.3 ? rgba(palette.star, 1) : palette.dust;
			dot(
				c,
				x0 + Math.cos(angle) * r * 1.05 * spreadX,
				y,
				0.5 + seeded(i * 5 + g) ** 2,
			);
		}
		c.globalAlpha = 1;
		const lit = Math.min(
			covered,
			2 + Math.round(8 * Math.sqrt(covered / total)),
		);
		const count = Math.max(5, lit);
		const points = Array.from({ length: count }, (_, i): [number, number] => {
			const angle =
				-2.9 + i * (5.4 / (count - 1)) + (seeded(g * 7 + i) - 0.5) * 0.5;
			const r = 22 + seeded(g * 19 + i) * 26;
			return [
				x0 + Math.cos(angle) * r * 1.15 * spreadX,
				y0 + Math.sin(angle) * r * 0.82 * spreadY,
			];
		});
		if (lit < points.length) {
			drawLine(c, palette, points, 0.07);
			c.fillStyle = palette.dim;
			for (const [x, y] of points.slice(lit)) dot(c, x, y, 1.1);
		}
		if (lit > 0) drawLine(c, palette, points.slice(0, lit), 0.16);
		for (const [i, [x, y]] of points.slice(0, lit).entries()) {
			// 空は背景なので、にじむ光は付けずに芯だけを置く
			c.fillStyle = rgba(palette.star, 0.8);
			dot(c, x, y, 1.2 + 0.7 * seeded(g + i * 3));
		}
	}
}

/** 番号ごとに決まる位置。名前を付けられないほど多い星を散らすときに使う */
export const scattered = (i: number): [x: number, y: number] => [
	seeded(i * 2 + 11.3),
	seeded(i * 2 + 40.7),
];
