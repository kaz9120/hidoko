// 通知表のカードの寸法と、並べる中身。画面（canvas）とリンクの画像（Worker）が同じ見た目になるように、両方で使う。

import type { Report } from "./report";

export const WIDTH = 1200;
export const HEIGHT = 630;
export const MARGIN = 72;

/** 10 教科の評価のグラフ */
export const RADAR = {
	x: 812,
	y: 296,
	radius: 184,
	line: 5,
	dot: 7,
	fill: 0.375,
};

/** グラフの i 番目の軸で、中心から ratio だけ離れた点。真上から時計回り */
export function radarPoint(i: number, ratio: number) {
	const angle = -Math.PI / 2 + (i * Math.PI) / 5;
	return {
		x: RADAR.x + Math.cos(angle) * RADAR.radius * ratio,
		y: RADAR.y + Math.sin(angle) * RADAR.radius * ratio,
	};
}

export const gradePoints = (grades: number[]) =>
	grades.map((grade, i) => radarPoint(i, grade / 5));

/** 左の数字の行。数字は右端をそろえ、1 文字ずつ描く */
export const ROW = {
	top: 256,
	height: 88,
	/** 行の上から、文字の下端まで */
	baseline: 56,
	/** 数字の右端 */
	right: 424,
	width: 456,
	size: 64,
};

/** 数字と、その幅。書体（Inter の太字）の幅に合わせてある */
export const NUMERALS = "0123456789,";
const WIDTHS = [43, 28, 40, 41, 43, 40, 42, 37, 42, 42, 21];
export const numeralWidth = (char: string) => WIDTHS[NUMERALS.indexOf(char)];

export const STATS = ["percent", "studied", "longest"] as const;

/** 行ごとの数。前に配ったリンクには正答率しか入っていないので、ないものは飛ばす */
export const statRows = (report: Report) =>
	STATS.flatMap((id, index) => {
		const value = report[id];
		return value === undefined
			? []
			: [{ id, index, value: value.toLocaleString("en-US") }];
	});

/** 数字の、1 文字ごとの左端 */
export function numeralCells(value: string) {
	let x = ROW.right;
	return [...value]
		.reverse()
		.map((char) => {
			x -= numeralWidth(char);
			return { char, x };
		})
		.reverse();
}
