import type { Copy } from "~/copy";
import { EXAM_GENRE_IDS } from "./genres";
import type { Report, TypeId } from "./report";
import {
	gradePoints,
	HEIGHT,
	MARGIN,
	NUMERALS,
	numeralCells,
	numeralWidth,
	RADAR,
	ROW,
	radarPoint,
	STATS,
	statRows,
	WIDTH,
} from "./report-layout";
import { SITE_URL } from "./site";

// 人に見せる画像。貼る場所の背景に左右されないように、画面のテーマによらず夜の色で描く。
// canvas は CSS の変数を読めないので、Takibi の tokens.css の値を書き写している。
export const COLOR = {
	surface: "#13110e",
	raised: "#1a1814",
	line: "#3a342b",
	strong: "#f5f1e6",
	muted: "#a8a094",
	brand: "#f47d3a",
	glow: "rgb(244 125 58 / 0.16)",
};

type Context = CanvasRenderingContext2D;

const FAMILY = '"Inter", "LINE Seed JP", sans-serif';

export function text(
	ctx: Context,
	value: string,
	x: number,
	y: number,
	size: number,
	color = COLOR.strong,
	{ weight = 700, align = "left" as CanvasTextAlign } = {},
) {
	ctx.font = `${weight} ${size}px ${FAMILY}`;
	ctx.fillStyle = color;
	ctx.textAlign = align;
	ctx.fillText(value, x, y);
}

export function dot(
	ctx: Context,
	x: number,
	y: number,
	radius: number,
	filled: boolean,
) {
	ctx.beginPath();
	ctx.arc(x, y, radius, 0, Math.PI * 2);
	ctx.fillStyle = filled ? COLOR.brand : COLOR.line;
	ctx.fill();
}

/** 背景と、下のアプリの名前 */
export function drawBase(ctx: Context, copy: Copy) {
	ctx.fillStyle = COLOR.surface;
	ctx.fillRect(0, 0, WIDTH, HEIGHT);
	const glow = ctx.createRadialGradient(180, HEIGHT, 0, 180, HEIGHT, 720);
	glow.addColorStop(0, COLOR.glow);
	glow.addColorStop(1, "rgb(244 125 58 / 0)");
	ctx.fillStyle = glow;
	ctx.fillRect(0, 0, WIDTH, HEIGHT);
	text(ctx, copy.site.name, MARGIN, HEIGHT - 48, 28);
	text(
		ctx,
		new URL(SITE_URL).host,
		WIDTH - MARGIN,
		HEIGHT - 48,
		26,
		COLOR.muted,
		{ weight: 500, align: "right" },
	);
}

function polygon(ctx: Context, points: { x: number; y: number }[]) {
	ctx.beginPath();
	for (const { x, y } of points) ctx.lineTo(x, y);
	ctx.closePath();
}

/** 通知表のうち、人によって変わらない部分。二つ名と、評価を描く前のグラフ */
export function drawReportBase(ctx: Context, copy: Copy, type: TypeId) {
	drawBase(ctx, copy);
	text(ctx, copy.report.page, MARGIN, 112, 32, COLOR.muted);
	text(ctx, copy.titles[type], MARGIN, 194, 54);
	ctx.strokeStyle = COLOR.line;
	for (let n = 1; n <= 5; n++) {
		polygon(
			ctx,
			EXAM_GENRE_IDS.map((_, i) => radarPoint(i, n / 5)),
		);
		ctx.lineWidth = n === 5 ? 3 : 1.5;
		ctx.stroke();
	}
	EXAM_GENRE_IDS.forEach((id, i) => {
		const { x, y } = radarPoint(i, 1.13);
		const side = Math.round(x - RADAR.x);
		// 長い英語の名前は、& の前で折り返す
		const lines = copy.genres[id].name.split(/ (?=&)/);
		const nudge = i === 0 ? -4 : i === 5 ? 12 : 0;
		lines.forEach((line, n) => {
			text(
				ctx,
				line,
				x,
				y + 10 + nudge + (n - (lines.length - 1) / 2) * 28,
				26,
				id === type ? COLOR.brand : COLOR.strong,
				{ align: side === 0 ? "center" : side > 0 ? "left" : "right" },
			);
		});
	});
}

/** 数字の行の、見出しと単位 */
export function drawStatLabel(
	ctx: Context,
	copy: Copy,
	id: (typeof STATS)[number],
	x: number,
	top: number,
	color = COLOR.muted,
) {
	const { label, unit } = copy.reportCard[id];
	text(ctx, label, x, top + ROW.baseline - 8, 28, color);
	const right = x + ROW.right - MARGIN;
	text(ctx, unit, right + 8, top + ROW.baseline, 30, color);
}

export function drawNumeral(
	ctx: Context,
	char: string,
	x: number,
	top: number,
	color: string,
) {
	const center = x + numeralWidth(char) / 2;
	text(ctx, char, center, top + ROW.baseline, ROW.size, color, {
		align: "center",
	});
}

/** 教養の通知表。左に二つ名と数字、右に 10 教科の評価のグラフを描く */
export function drawReport(ctx: Context, copy: Copy, report: Report) {
	drawReportBase(ctx, copy, report.type);
	for (const { id, index, value } of statRows(report)) {
		const top = ROW.top + ROW.height * index;
		drawStatLabel(ctx, copy, id, MARGIN, top);
		for (const { char, x } of numeralCells(value)) {
			drawNumeral(ctx, char, x, top, index ? COLOR.strong : COLOR.brand);
		}
	}
	const points = gradePoints(report.grades);
	polygon(ctx, points);
	ctx.globalAlpha = RADAR.fill;
	ctx.fillStyle = COLOR.brand;
	ctx.fill();
	ctx.globalAlpha = 1;
	ctx.strokeStyle = COLOR.brand;
	ctx.lineWidth = RADAR.line;
	ctx.lineJoin = "round";
	ctx.stroke();
	for (const { x, y } of points) dot(ctx, x, y, RADAR.dot, true);
}

/**
 * Worker がリンクの画像に重ねる部品。黒地に白で、見出しと単位を 1 行ずつ、最後の行に数字を並べる。
 */
export function drawReportParts(ctx: Context, copy: Copy) {
	ctx.fillStyle = "#000";
	ctx.fillRect(0, 0, ROW.width, ROW.height * (STATS.length + 1));
	STATS.forEach((id, i) => {
		drawStatLabel(ctx, copy, id, 0, ROW.height * i, "#fff");
	});
	let x = 0;
	for (const char of NUMERALS) {
		drawNumeral(ctx, char, x, ROW.height * STATS.length, "#fff");
		x += numeralWidth(char);
	}
}

/** 描く文字を集めてから書体を読み込み、描き直す。読み込む前に描くと、別の書体になる */
export async function drawWithFonts(ctx: Context, draw: () => void) {
	let used = "";
	const fillText = ctx.fillText.bind(ctx);
	ctx.fillText = (value, x, y) => {
		used += value;
		fillText(value, x, y);
	};
	draw();
	await Promise.all(
		[500, 700].map((weight) =>
			document.fonts.load(`${weight} 32px ${FAMILY}`, used),
		),
	);
	draw();
}

export async function reportImage(copy: Copy, report: Report): Promise<Blob> {
	const canvas = document.createElement("canvas");
	canvas.width = WIDTH;
	canvas.height = HEIGHT;
	const ctx = canvas.getContext("2d");
	if (!ctx) throw new Error("canvas が使えません");
	// 書体を読み込めなくても、先に端末の書体で描いたものが残る
	await drawWithFonts(ctx, () => {
		drawReport(ctx, copy, report);
	}).catch(() => undefined);
	return new Promise((resolve, reject) =>
		canvas.toBlob(
			(blob) =>
				blob ? resolve(blob) : reject(new Error("画像にできませんでした")),
			"image/png",
		),
	);
}
