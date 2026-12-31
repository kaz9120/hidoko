import type { Meta, StoryObj } from "@storybook/react-vite";
import { TooltipProvider } from "takibi-design-system";

import { SnapcropProvider } from "~/contexts/snapcrop-context";

import { SiteHeader } from "./site-header";

/**
 * snapcrop 画面最上段に貼り付くヘッダ。ロゴ・取り込み手段 (スクショ / 貼り付け
 * / ファイル)・編集系コントロール (ズーム / undo / redo) を左に、ヘルプ /
 * テーマ切替 / 設定と、書き出し系 (PNG ダウンロード / コピー / X シェア) を
 * 右に並べる。`SnapcropContext` を購読しているため、
 * Storybook では SnapcropProvider と TooltipProvider で wrap する必要がある。
 *
 * @summary 画面上端のヘッダ
 */
const meta = {
	title: "snapcrop/Layout/SiteHeader",
	component: SiteHeader,
	parameters: {
		layout: "fullscreen",
	},
	decorators: [
		(Story) => (
			<SnapcropProvider>
				<TooltipProvider>
					<Story />
				</TooltipProvider>
			</SnapcropProvider>
		),
	],
} satisfies Meta<typeof SiteHeader>;

export default meta;

type Story = StoryObj<typeof meta>;

/**
 * 画像を開く前。使えない道具は出さず、ヘルプとテーマの切り替えだけを置く。
 * @summary 画像を開く前
 */
export const Default: Story = {};
