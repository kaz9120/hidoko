import type { Meta, StoryObj } from "@storybook/react-vite";
import { addDays } from "~/lib/streak";
import { withPage } from "./story-page";
import { StudyCalendar } from "./study-calendar";

const TODAY = "2026-12-30";
// 7 日に 1 日ほど休み、解いた数は日によって違う
const days = Object.fromEntries(
	Array.from({ length: 60 }, (_, i) => i)
		.filter((i) => i % 7 !== 5)
		.map((i) => [
			addDays(TODAY, -i),
			{ seen: ((i * 17) % 70) + 5, correct: ((i * 17) % 70) + 1 },
		]),
);

/**
 * 続けた日数と、16 週間の日ごとの解いた数。濃さは 1 日の目標に対する割合で決まる。
 *
 * @summary 解いた日のカレンダー
 */
const meta = {
	title: "quiz/StudyCalendar",
	component: StudyCalendar,
	args: { today: TODAY, daily: 60, days },
	decorators: [withPage],
	parameters: { frame: "w-80" },
} satisfies Meta<typeof StudyCalendar>;

export default meta;

type Story = StoryObj<typeof meta>;

/** @summary 2 か月ほど続けたところ */
export const Default: Story = {};

/** @summary まだ解いていない */
export const Empty: Story = { args: { days: undefined } };
