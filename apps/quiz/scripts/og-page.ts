// draw-og.ts がブラウザの中で動かす部分。

import { CHALLENGE_SIZE } from "../app/lib/challenge";
import { EXAM_GENRES } from "../app/lib/genres";
import { TYPES, type TypeId } from "../app/lib/report";
import {
	COLOR,
	dot,
	drawBase,
	HEIGHT,
	loadFonts,
	MARGIN,
	text,
	WIDTH,
} from "../app/lib/share-image";

type Context = CanvasRenderingContext2D;

function drawSite(ctx: Context) {
	text(ctx, "10ジャンルの教養を、", MARGIN, 220, 80);
	text(ctx, "4択で試す", MARGIN, 324, 80);
	text(
		ctx,
		"解説つきの4,000問以上。ログインなしで始められます。",
		MARGIN,
		410,
		32,
		COLOR.muted,
	);
}

function drawChallenge(ctx: Context, score: number | undefined) {
	text(ctx, "挑戦状", MARGIN, 124, 32, COLOR.muted);
	if (score === undefined) {
		text(ctx, "この問題、", MARGIN, 260, 84);
		text(ctx, "何問わかりますか", MARGIN, 368, 84);
		return;
	}
	text(ctx, `${CHALLENGE_SIZE}問中`, MARGIN, 270, 64);
	const lead = ctx.measureText(`${CHALLENGE_SIZE}問中`).width;
	text(ctx, `${score}`, MARGIN + lead + 20, 280, 170, COLOR.brand);
	const number = ctx.measureText(`${score}`).width;
	text(ctx, "問正解", MARGIN + lead + number + 40, 270, 64);
	for (let i = 0; i < CHALLENGE_SIZE; i++) {
		dot(ctx, MARGIN + 24 + i * 72, 362, 24, i < score);
	}
	text(ctx, "同じ10問で、点を比べませんか", MARGIN, 470, 40);
}

function drawReportCover(ctx: Context, type: TypeId) {
	text(ctx, "教養の通知表", MARGIN, 124, 32, COLOR.muted);
	text(ctx, TYPES[type], MARGIN, 290, 88);
	EXAM_GENRES.forEach((genre, i) => {
		const x = MARGIN + (i % 5) * 212;
		const y = 390 + Math.floor(i / 5) * 60;
		const best = type === "all" || genre.id === type;
		dot(ctx, x + 10, y - 10, 10, best);
		text(ctx, genre.name, x + 32, y, 28, best ? COLOR.strong : COLOR.muted);
	});
}

async function drawOg(name: string): Promise<string> {
	const canvas = document.createElement("canvas");
	canvas.width = WIDTH;
	canvas.height = HEIGHT;
	const ctx = canvas.getContext("2d") as Context;
	const draw = () => {
		drawBase(ctx);
		if (name === "site") drawSite(ctx);
		else if (name.startsWith("report-")) {
			drawReportCover(ctx, name.slice("report-".length) as TypeId);
		} else {
			const score = name.split("-")[1];
			drawChallenge(ctx, score === undefined ? undefined : Number(score));
		}
	};
	// 使う文字を集めるために一度描き、書体を読み込んでから描き直す
	let used = "";
	const fillText = ctx.fillText.bind(ctx);
	ctx.fillText = (value, x, y) => {
		used += value;
		fillText(value, x, y);
	};
	draw();
	await loadFonts(used);
	draw();
	return canvas.toDataURL("image/png").split(",")[1];
}

(globalThis as unknown as { drawOg: typeof drawOg }).drawOg = drawOg;
