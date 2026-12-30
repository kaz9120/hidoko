import { EXAM_GENRES } from "./genres";
import { averageGrade, type Report, TYPES } from "./report";
import { SITE_NAME, SITE_URL } from "./site";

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

/** 背景と、右下のアプリの名前 */
export function drawBase(ctx: Context) {
	ctx.fillStyle = COLOR.surface;
	ctx.fillRect(0, 0, WIDTH, HEIGHT);
	const glow = ctx.createRadialGradient(180, HEIGHT, 0, 180, HEIGHT, 720);
	glow.addColorStop(0, COLOR.glow);
	glow.addColorStop(1, "rgb(244 125 58 / 0)");
	ctx.fillStyle = glow;
	ctx.fillRect(0, 0, WIDTH, HEIGHT);
	text(ctx, SITE_NAME, MARGIN, HEIGHT - 48, 28);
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

/** 左に二つ名と正答率、右に 10 教科の評価 */
export function drawReport(ctx: Context, report: Report) {
	drawBase(ctx);
	text(ctx, "教養の通知表", MARGIN, 112, 28, COLOR.muted);
	text(ctx, TYPES[report.type], MARGIN, 178, 46);
	text(ctx, "初見の正答率", MARGIN, 290, 26, COLOR.muted);
	text(ctx, `${report.percent}`, MARGIN - 6, 420, 140, COLOR.brand);
	const numberWidth = ctx.measureText(`${report.percent}`).width;
	text(ctx, "%", MARGIN + numberWidth + 4, 420, 60, COLOR.brand);
	text(
		ctx,
		`評価の平均 ${averageGrade(report.grades).toFixed(1)}${report.days > 0 ? `・学習 ${report.days}日` : ""}`,
		MARGIN,
		486,
		30,
	);

	const left = 540;
	const top = 72;
	const row = 44;
	ctx.fillStyle = COLOR.raised;
	ctx.beginPath();
	ctx.roundRect(left, top, WIDTH - MARGIN - left, row * 10 + 24, 16);
	ctx.fill();
	EXAM_GENRES.forEach((genre, i) => {
		const y = top + 12 + row * i;
		if (i > 0) {
			ctx.fillStyle = COLOR.line;
			ctx.fillRect(left + 28, y, WIDTH - MARGIN - left - 56, 1);
		}
		const grade = report.grades[i];
		text(ctx, genre.name, left + 28, y + 32, 26);
		for (let n = 0; n < 5; n++) {
			dot(ctx, left + 300 + n * 34, y + row / 2, 9, n < grade);
		}
		text(ctx, `${grade}`, WIDTH - MARGIN - 32, y + 33, 30, COLOR.strong, {
			align: "right",
		});
	});
}

/** 文字の形を先に読み込む。読み込む前に描くと、別の書体になる */
export const loadFonts = (sample: string) =>
	Promise.all(
		[500, 700].map((weight) =>
			document.fonts.load(`${weight} 32px ${FAMILY}`, sample),
		),
	);

export async function reportImage(report: Report): Promise<Blob> {
	// 書体を読み込めなくても、端末の書体で描く
	await loadFonts(
		`${SITE_NAME}${TYPES[report.type]}教養の通知表初見の正答率評価の平均・学習日%.0123456789quiz.y-kaz.com${EXAM_GENRES.map((g) => g.name).join("")}`,
	).catch(() => undefined);
	const canvas = document.createElement("canvas");
	canvas.width = WIDTH;
	canvas.height = HEIGHT;
	const ctx = canvas.getContext("2d");
	if (!ctx) throw new Error("canvas が使えません");
	drawReport(ctx, report);
	return new Promise((resolve, reject) =>
		canvas.toBlob(
			(blob) =>
				blob ? resolve(blob) : reject(new Error("画像にできませんでした")),
			"image/png",
		),
	);
}
