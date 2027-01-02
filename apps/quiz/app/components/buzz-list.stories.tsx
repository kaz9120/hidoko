import type { Meta, StoryObj } from "@storybook/react-vite";
import { BuzzList } from "./buzz-list";

/**
 * 早押しの復習の結果。棒が短いほど、早く思い出せている。
 *
 * @summary 早押しの結果
 */
const meta = {
	title: "quiz/BuzzList",
	component: BuzzList,
	parameters: { frame: "w-88" },
} satisfies Meta<typeof BuzzList>;

export default meta;

/** @summary 正解、不正解、押さなかった問題 */
export const Mixed: StoryObj<typeof meta> = {
	args: {
		items: [
			{
				id: "a",
				answer: "ジャン・ヴァルジャン",
				correct: true,
				at: 0.4,
				days: 3,
			},
			{ id: "b", answer: "チューリップ", correct: true, at: 1, days: 1 },
			{ id: "c", answer: "デタント", correct: false, at: 0.7, days: 0 },
			{ id: "d", answer: "フードデザート", correct: false, days: 0 },
		],
	},
};
