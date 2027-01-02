import type { Meta, StoryObj } from "@storybook/react-vite";
import { Markdown } from "./markdown";

const meta = {
	title: "studio/Markdown",
	component: Markdown,
	args: {
		text: `朝の焚き火は**火口**で決まる。[作り方](https://example.com)は前に書いた。

## 集めるもの

- 杉の葉
- 白樺の皮

1. 細い枝を組む
2. \`火口\` を入れる

> 火は、急がせると消える。

![](assets/fire.svg)
*2 本目の薪を入れたところ*

https://example.com/previous

---

おしまい。`,
		assets: {
			"assets/fire.svg":
				"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 160 60'%3E%3Crect width='160' height='60' fill='%23a65b2a'/%3E%3C/svg%3E",
		},
	},
	decorators: [
		(Story) => (
			<div className="max-w-2xl">
				<Story />
			</div>
		),
	],
} satisfies Meta<typeof Markdown>;

export default meta;

export const Default: StoryObj<typeof meta> = {};

export const Table: StoryObj<typeof meta> = {
	args: {
		text: `## 流れ

| 時間 | 話すこと | 見せるもの |
|---|---|---|
| 2 分 | 1. 7 年止まっていた**焚き火**を、3 日でおこせた | 最初の火の写真 |
| 10 分 | 2. 火のしくみ。燃えるもの、空気、熱の 3 つだけを、同じ焚き火で順に見せる | 図鑑の p23、p30 をもとにした図 |
| 3 分 | 3. 最初の週末にやること | やること 3 つ |

表のあとの文。`,
	},
};
