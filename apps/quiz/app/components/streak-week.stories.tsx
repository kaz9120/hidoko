import type { Meta, StoryObj } from "@storybook/react-vite";
import { addDays } from "~/lib/streak";
import { withPage } from "./story-page";
import { StreakWeek } from "./streak-week";

const TODAY = "2026-12-30";
const daysAgo = (...list: number[]) =>
	Object.fromEntries(
		list.map((n) => [addDays(TODAY, -n), { seen: 20, correct: 14 }]),
	);

/**
 * 続けて解いた日数と、この 7 日間に解いた日。
 *
 * @summary 連続日数と 7 日間
 */
const meta = {
	title: "quiz/StreakWeek",
	component: StreakWeek,
	args: { today: TODAY, days: undefined },
	decorators: [withPage],
	parameters: { frame: "w-80" },
} satisfies Meta<typeof StreakWeek>;

export default meta;

type Story = StoryObj<typeof meta>;

/** @summary まだ 1 日も解いていない */
export const FirstDay: Story = {};

/** @summary 続いていて、今日はまだ解いていない */
export const NotYetToday: Story = { args: { days: daysAgo(1, 2, 3, 4) } };

/** @summary 今日も解いた */
export const DoneToday: Story = { args: { days: daysAgo(0, 1, 2, 3, 4) } };

/** @summary 途切れたあと */
export const Broken: Story = { args: { days: daysAgo(2, 3, 5, 8) } };

/** @summary 英語の画面 */
export const English: Story = {
	args: { days: daysAgo(1, 2, 3, 4) },
	parameters: { path: "/en/" },
};
