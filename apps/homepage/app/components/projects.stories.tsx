import type { Meta, StoryObj } from "@storybook/react-vite";

import { Projects } from "./projects";

/**
 * 作ったものの一覧。`~/data/projects.ts` の先頭の 1 件を大きく、残りを横に並べる。
 * 押すとアプリ本体か、その開発の記事を開く。
 *
 * @summary 作ったものの一覧
 */
const meta = {
	title: "homepage/Projects",
	component: Projects,
	parameters: {
		layout: "padded",
	},
} satisfies Meta<typeof Projects>;

export default meta;

type Story = StoryObj<typeof meta>;

/**
 * 全件を並べる。
 * @summary 既定の表示
 */
export const Default: Story = {};
