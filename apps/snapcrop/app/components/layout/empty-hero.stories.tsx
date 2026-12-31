import type { Meta, StoryObj } from "@storybook/react-vite";

import { SnapcropProvider } from "~/contexts/snapcrop-context";
import { EmptyHero } from "./empty-hero";

/**
 * 画像がまだないときに editor 全面へ出す画面。ロゴと見出しの下に、画面を撮る /
 * 画像を開くの 2 つのボタンを置く。
 *
 * @summary 画像未ロード時の空状態ヒーロー
 */
const meta = {
	title: "snapcrop/Layout/EmptyHero",
	component: EmptyHero,
	parameters: {
		layout: "fullscreen",
	},
	decorators: [
		(Story) => (
			<SnapcropProvider>
				<div className="flex h-[480px] flex-col bg-surface-sunken">
					<Story />
				</div>
			</SnapcropProvider>
		),
	],
} satisfies Meta<typeof EmptyHero>;

export default meta;

type Story = StoryObj<typeof meta>;

/**
 * @summary 初期表示
 */
export const Default: Story = {
	args: {
		isDragging: false,
	},
};

/**
 * ファイルをドラッグして枠に近づけた状態。点線枠が accent 色に染まり、
 * 案内がドロップを促す文に替わる。
 * @summary ドラッグ中
 */
export const Dragging: Story = {
	args: {
		isDragging: true,
	},
};

/** @summary 英語の画面 */
export const English: Story = {
	args: {
		isDragging: false,
	},
	parameters: { path: "/en/" },
};
