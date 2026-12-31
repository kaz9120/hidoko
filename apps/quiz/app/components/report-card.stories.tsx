import type { Meta, StoryObj } from "@storybook/react-vite";
import type { Report } from "~/lib/report";
import { ReportCard, useReportImage } from "./report-card";

const Card = ({ report }: { report: Report }) => (
	<ReportCard image={useReportImage(report)} report={report} />
);

/**
 * 教養の通知表。10 教科の 5 段階の評価と、得意に合わせた二つ名を、人に送れる 1 枚の画像にする。
 *
 * @summary 教養の通知表
 */
const meta = {
	title: "quiz/ReportCard",
	component: Card,
	parameters: { frame: "w-160" },
	args: {
		report: {
			type: "science",
			percent: 72,
			grades: [4, 3, 3, 4, 4, 5, 3, 2, 4, 3],
			studied: 1160,
			longest: 7,
		},
	},
	// 画像はあとから出るので、できあがるまで待つ
	play: async ({ canvasElement }) => {
		while (!canvasElement.querySelector("img")?.naturalWidth) {
			await new Promise((resolve) => setTimeout(resolve, 50));
		}
	},
} satisfies Meta<typeof Card>;

export default meta;

type Story = StoryObj<typeof meta>;

/** @summary 得意な教科がある */
export const Best: Story = {};

/** @summary 英語の画面 */
export const English: Story = { parameters: { path: "/en/" } };
