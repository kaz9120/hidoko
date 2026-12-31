import type { Copy } from "~/copy";
import { EXAM_GENRE_IDS } from "./genres";
import type { Report } from "./report";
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

export const WIDTH = 1200;
export const HEIGHT = 630;
export const MARGIN = 72;

/** 通知表は、スマートフォンの幅で見ても文字が読めるように縦長にする */
export const REPORT_WIDTH = 1080;
export const REPORT_HEIGHT = 1350;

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
export function drawBase(
	ctx: Context,
	copy: Copy,
	width = WIDTH,
	height = HEIGHT,
) {
	ctx.fillStyle = COLOR.surface;
	ctx.fillRect(0, 0, width, height);
	const glow = ctx.createRadialGradient(180, height, 0, 180, height, 720);
	glow.addColorStop(0, COLOR.glow);
	glow.addColorStop(1, "rgb(244 125 58 / 0)");
	ctx.fillStyle = glow;
	ctx.fillRect(0, 0, width, height);
	text(ctx, copy.site.name, MARGIN, height - 48, 28);
	text(
		ctx,
		new URL(SITE_URL).host,
		width - MARGIN,
		height - 48,
		26,
		COLOR.muted,
		{ weight: 500, align: "right" },
	);
}

/** 上から、二つ名、正答率、10 教科の評価 */
function drawReport(ctx: Context, copy: Copy, report: Report) {
	const right = REPORT_WIDTH - MARGIN;
	drawBase(ctx, copy, REPORT_WIDTH, REPORT_HEIGHT);
	text(ctx, copy.report.page, MARGIN, 116, 36, COLOR.muted);
	text(ctx, copy.titles[report.type], MARGIN, 208, 76);
	text(ctx, copy.reportCard.accuracy, MARGIN, 300, 36, COLOR.muted);
	text(ctx, `${report.percent}`, MARGIN - 6, 438, 160, COLOR.brand);
	const numberWidth = ctx.measureText(`${report.percent}`).width;
	text(ctx, "%", MARGIN + numberWidth + 6, 438, 72, COLOR.brand);

	const top = 490;
	const row = 72;
	ctx.fillStyle = COLOR.raised;
	ctx.beginPath();
	ctx.roundRect(MARGIN, top, right - MARGIN, row * 10 + 24, 24);
	ctx.fill();
	EXAM_GENRE_IDS.forEach((id, i) => {
		const y = top + 12 + row * i;
		if (i > 0) {
			ctx.fillStyle = COLOR.line;
			ctx.fillRect(MARGIN + 36, y, right - MARGIN - 72, 1);
		}
		const grade = report.grades[i];
		text(ctx, copy.genres[id].name, MARGIN + 36, y + 50, 40);
		for (let n = 0; n < 5; n++) {
			dot(ctx, right - 296 + n * 46, y + row / 2, 13, n < grade);
		}
		text(ctx, `${grade}`, right - 36, y + 51, 44, COLOR.strong, {
			align: "right",
		});
	});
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
	canvas.width = REPORT_WIDTH;
	canvas.height = REPORT_HEIGHT;
	const ctx = canvas.getContext("2d");
	if (!ctx) throw new Error("canvas が使えません");
	// 書体を読み込めなくても、先に端末の書体で描いたものが残る
	await drawWithFonts(ctx, () => drawReport(ctx, copy, report)).catch(
		() => undefined,
	);
	return new Promise((resolve, reject) =>
		canvas.toBlob(
			(blob) =>
				blob ? resolve(blob) : reject(new Error("画像にできませんでした")),
			"image/png",
		),
	);
}
