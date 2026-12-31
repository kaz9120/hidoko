import type { Meta, StoryObj } from "@storybook/react-vite";

import { Footer } from "./footer";

/**
 * ページ最下部のコピーライト。年号は描画時の `new Date().getFullYear()` を使う
 * ため、story を開いたタイミングの年が出る。
 *
 * @summary コピーライト
 */
const meta = {
	title: "homepage/Footer",
	component: Footer,
	parameters: {
		layout: "fullscreen",
	},
} satisfies Meta<typeof Footer>;

export default meta;

type Story = StoryObj<typeof meta>;

/**
 * 既定の表示。本番ページの最下端に置かれるレイアウトをそのまま見る。
 * @summary 既定の表示
 */
export const Default: Story = {};
