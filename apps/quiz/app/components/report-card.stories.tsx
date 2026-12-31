import type { Meta, StoryObj } from "@storybook/react-vite";
import { ReportCard } from "./report-card";
import { withPage } from "./story-page";

/**
 * 教養の通知表。10 教科の 5 段階の評価と、得意に合わせた二つ名を見せる。
 *
 * @summary 教養の通知表
 */
const meta = {
	title: "quiz/ReportCard",
	component: ReportCard,
	decorators: [withPage],
	args: {
		report: {
			type: "science",
			percent: 72,
			grades: [4, 3, 3, 4, 4, 5, 3, 2, 4, 3],
			days: 28,
		},
	},
} satisfies Meta<typeof ReportCard>;

export default meta;

type Story = StoryObj<typeof meta>;

/** @summary 得意な教科がある */
export const Best: Story = {};

/** @summary どの教科も高い */
export const AllRound: Story = {
	args: {
		report: {
			type: "all",
			percent: 91,
			grades: [5, 5, 4, 5, 5, 5, 4, 5, 5, 5],
			days: 0,
		},
	},
};

/** @summary 英語の画面 */
export const English: Story = { parameters: { path: "/en/" } };
