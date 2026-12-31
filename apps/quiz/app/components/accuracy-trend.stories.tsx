import type { Meta, StoryObj } from "@storybook/react-vite";
import { AccuracyTrend } from "./accuracy-trend";

const weeks = (rates: (number | undefined)[]) =>
	rates.flatMap((rate, i) =>
		rate === undefined
			? []
			: [
					{
						start: `2026-${i < 6 ? "11" : "12"}-${10 + (i % 6) * 3}`,
						position: i / (rates.length - 1),
						rate,
					},
				],
	);

/**
 * 週ごとの正答率。解いた数が少ない週は飛ばす。
 *
 * @summary 正答率の推移
 */
const meta = {
	title: "quiz/AccuracyTrend",
	component: AccuracyTrend,
	parameters: { frame: "w-80" },
	args: {
		weeks: weeks([
			0.52,
			0.55,
			0.51,
			undefined,
			0.6,
			0.63,
			0.62,
			0.68,
			undefined,
			0.7,
			0.77,
			0.74,
		]),
	},
} satisfies Meta<typeof AccuracyTrend>;

export default meta;

type Story = StoryObj<typeof meta>;

/** @summary 途中に休んだ週がある */
export const Default: Story = {};

/** @summary 全問正解の週がある */
export const Perfect: Story = { args: { weeks: weeks([0.2, 0.9, 1]) } };
