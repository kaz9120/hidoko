import type { Meta, StoryObj } from "@storybook/react-vite";
import { Campfire } from "./campfire";

/**
 * 点の集まりで描く焚き火。ホームでは続けた日数、問題と結果の画面では正解の数で育つ。
 *
 * @summary 焚き火
 */
const meta = {
	title: "quiz/Campfire",
	component: Campfire,
	args: { level: 1, grounded: true, className: "inset-0 size-full" },
	parameters: { frame: "relative h-96 w-96" },
} satisfies Meta<typeof Campfire>;

export default meta;

type Story = StoryObj<typeof meta>;

/** @summary 30 日続いたとき */
export const Full: Story = {};

/** @summary 1 日目 */
export const FirstDay: Story = { args: { level: 0.5 } };

/** @summary まだ火がないとき */
export const Unlit: Story = { args: { level: 0 } };

/** @summary 昼 */
export const Light: Story = { globals: { theme: "light" } };

/** @summary 問題と結果の画面で、下の縁から上がる火 */
export const FromEdge: Story = { args: { grounded: false, level: 0.6 } };
