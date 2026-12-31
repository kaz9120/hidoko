// draw-og.ts がブラウザの中で動かす部分。

import { fill, type Locale } from "app-kit/copy";
import { type Copy, getCopy } from "../app/copy";
import { CHALLENGE_SIZE } from "../app/lib/challenge";
import type { TypeId } from "../app/lib/report";
import { HEIGHT, MARGIN, ROW, STATS, WIDTH } from "../app/lib/report-layout";
import {
	COLOR,
	dot,
	drawBase,
	drawReportBase,
	drawReportParts,
	drawWithFonts,
	text,
} from "../app/lib/share-image";

type Context = CanvasRenderingContext2D;

function drawSite(ctx: Context, { image }: Copy) {
	text(ctx, image.siteLine1, MARGIN, 220, 80);
	text(ctx, image.siteLine2, MARGIN, 324, 80);
	text(ctx, image.siteLead, MARGIN, 410, 32, COLOR.muted);
}

function drawChallenge(ctx: Context, copy: Copy, score: number | undefined) {
	const { image } = copy;
	text(ctx, copy.challenge.page, MARGIN, 124, 32, COLOR.muted);
	if (score === undefined) {
		text(ctx, image.challengeLine1, MARGIN, 260, 84);
		text(ctx, image.challengeLine2, MARGIN, 368, 84);
		return;
	}
	// 点だけを大きく描く
	const [before, after] = fill(image.challengeScore, {
		score: "\n",
		total: CHALLENGE_SIZE,
	}).split("\n");
	let x = MARGIN;
	if (before) {
		text(ctx, before, x, 270, 64);
		x += ctx.measureText(before).width + 20;
	}
	text(ctx, `${score}`, x, 280, 170, COLOR.brand);
	x += ctx.measureText(`${score}`).width + 20;
	text(ctx, after, x, 270, 64);
	for (let i = 0; i < CHALLENGE_SIZE; i++) {
		dot(ctx, MARGIN + 24 + i * 72, 362, 24, i < score);
	}
	text(ctx, image.challengeLead, MARGIN, 470, 40);
}

async function drawOg(locale: Locale, name: string): Promise<string> {
	const isParts = name === "report/parts";
	const canvas = document.createElement("canvas");
	canvas.width = isParts ? ROW.width : WIDTH;
	canvas.height = isParts ? ROW.height * (STATS.length + 1) : HEIGHT;
	const ctx = canvas.getContext("2d") as Context;
	const copy = getCopy(locale);
	await drawWithFonts(ctx, () => {
		if (isParts) return drawReportParts(ctx, copy);
		if (name.startsWith("report/")) {
			return drawReportBase(ctx, copy, name.slice("report/".length) as TypeId);
		}
		drawBase(ctx, copy);
		if (name === "site") return drawSite(ctx, copy);
		const score = name.split("-")[1];
		drawChallenge(ctx, copy, score === undefined ? undefined : Number(score));
	});
	return canvas.toDataURL("image/png").split(",")[1];
}

(globalThis as unknown as { drawOg: typeof drawOg }).drawOg = drawOg;
