import type { Meta, StoryObj } from "@storybook/react-vite";
import { HighlightList } from "./highlight-list";
import { withPage } from "./story-page";

/**
 * 結果の画面で、続けた成果を知らせる一覧。節目だけ枠の色が変わり、火の粉が散る。
 *
 * @summary 解き終えたときの知らせ
 */
const meta = {
	title: "quiz/HighlightList",
	component: HighlightList,
	decorators: [withPage],
	parameters: { frame: "w-80" },
} satisfies Meta<typeof HighlightList>;

export default meta;

type Story = StoryObj<typeof meta>;

/** @summary 節目ではない日 */
export const Ordinary: Story = {
	args: {
		items: [
			{
				kind: "streak",
				title: "5日連続です",
				note: "次の節目は7日です",
				special: false,
			},
			{
				kind: "recovered",
				title: "前に間違えた3問に正解しました",
				special: false,
			},
		],
	},
};

/** @summary 節目の日 */
export const Milestone: Story = {
	args: {
		items: [
			{
				kind: "streak",
				title: "7日連続です",
				note: "これまでで最も長く続いています",
				special: true,
			},
			{
				kind: "goal",
				title: "今日の目標に届きました",
				note: "今日は60問解きました",
				special: true,
			},
		],
	},
};
