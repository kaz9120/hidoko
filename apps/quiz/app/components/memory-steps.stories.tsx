import type { Meta, StoryObj } from "@storybook/react-vite";
import { MemorySteps } from "./memory-steps";

const meta = {
	title: "Quiz/MemorySteps",
	component: MemorySteps,
	args: { days: 1, done: 1, next: 3 },
} satisfies Meta<typeof MemorySteps>;
export default meta;
type Story = StoryObj<typeof meta>;

/** @summary 間違えた次の日に思い出せた */
export const First: Story = {};

/** @summary 迷った末に正解した */
export const Slow: Story = {
	args: { days: 3, done: 1, next: 3, isSlow: true },
};

/** @summary 最後の段まで思い出せた */
export const Last: Story = { args: { days: 30, done: 5, next: 30 } };
