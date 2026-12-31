// draw-og.ts がブラウザの中で動かす部分。

import { fill, type Locale } from "app-kit/copy";
import { type Copy, getCopy } from "../app/copy";
import { CHALLENGE_SIZE } from "../app/lib/challenge";
import { EXAM_GENRE_IDS } from "../app/lib/genres";
import type { TypeId } from "../app/lib/report";
import {
	COLOR,
	dot,
	drawBase,
	drawWithFonts,
	HEIGHT,
	MARGIN,
	text,
	WIDTH,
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

function drawReportCover(ctx: Context, copy: Copy, type: TypeId, en: boolean) {
	text(ctx, copy.report.page, MARGIN, 124, 32, COLOR.muted);
	text(ctx, copy.titles[type], MARGIN, 290, 88);
	// 英語の名前は長いので、列を減らす
	const [columns, width, size, row] = en ? [4, 300, 24, 50] : [5, 212, 28, 60];
	EXAM_GENRE_IDS.forEach((id, i) => {
		const x = MARGIN + (i % columns) * width;
		const y = 390 + Math.floor(i / columns) * row;
		const best = type === "all" || id === type;
		dot(ctx, x + 10, y - 10, 10, best);
		const color = best ? COLOR.strong : COLOR.muted;
		text(ctx, copy.genres[id].name, x + 32, y, size, color);
	});
}

async function drawOg(locale: Locale, name: string): Promise<string> {
	const canvas = document.createElement("canvas");
	canvas.width = WIDTH;
	canvas.height = HEIGHT;
	const ctx = canvas.getContext("2d") as Context;
	const copy = getCopy(locale);
	await drawWithFonts(ctx, () => {
		drawBase(ctx, copy);
		if (name === "site") drawSite(ctx, copy);
		else if (name.startsWith("report-")) {
			const type = name.slice("report-".length) as TypeId;
			drawReportCover(ctx, copy, type, locale === "en");
		} else {
			const score = name.split("-")[1];
			drawChallenge(ctx, copy, score === undefined ? undefined : Number(score));
		}
	});
	return canvas.toDataURL("image/png").split(",")[1];
}

(globalThis as unknown as { drawOg: typeof drawOg }).drawOg = drawOg;
