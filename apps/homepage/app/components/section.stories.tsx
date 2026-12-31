import type { Meta, StoryObj } from "@storybook/react-vite";

import { Section } from "./section";

/**
 * トップページの各セクションを包む汎用 wrapper。`title` の右に外への導線 `more` を置き、
 * 下に本文 `children` を並べる。`id` はアンカー遷移先に使う。
 *
 * @summary セクション見出し付きの wrapper
 */
const meta = {
	title: "homepage/Section",
	component: Section,
	parameters: {
		layout: "padded",
	},
} satisfies Meta<typeof Section>;

export default meta;

type Story = StoryObj<typeof meta>;

/**
 * 見出しと本文の標準形。
 * @summary 標準形
 */
export const Default: Story = {
	args: {
		id: "about",
		title: "焚き火のそばで、火床をつくる",
		children: (
			<p className="m-0 max-w-[60ch] text-[14.5px] leading-[1.8] text-fg-muted">
				ここにセクションの本文が入る。Bio や Decks など、他のコンポーネントを
				そのまま children として渡す想定。
			</p>
		),
	},
};

/**
 * 見出しの右に外への導線を置いたパターン。
 * @summary more 導線あり
 */
export const WithMore: Story = {
	args: {
		id: "decks",
		title: "登壇資料",
		children: (
			<p className="m-0 text-[14.5px] leading-[1.8] text-fg-muted">
				ここに資料カードが並ぶ想定。
			</p>
		),
		more: (
			<a
				href="https://speakerdeck.com/"
				target="_blank"
				rel="noreferrer"
				className="inline-flex items-center gap-1.5 text-[13.5px] font-medium text-brand"
			>
				Speaker Deck
			</a>
		),
	},
};
