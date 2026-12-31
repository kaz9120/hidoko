import type { Meta, StoryObj } from "@storybook/react-vite";
import { Markdown } from "./markdown";

const meta = {
	title: "hokuchi/Markdown",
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
