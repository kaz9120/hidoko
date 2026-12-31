import type { Meta, StoryObj } from "@storybook/react-vite";
import { addDays } from "~/lib/streak";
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
 * 続けた日数と、日ごとの解いた数。幅が広いほど、前の週まで見える。
 *
 * @summary 解いた日のカレンダー
 */
const meta = {
	title: "quiz/StudyCalendar",
	component: StudyCalendar,
	args: { today: TODAY, days },
	parameters: { frame: "w-80" },
} satisfies Meta<typeof StudyCalendar>;

export default meta;

type Story = StoryObj<typeof meta>;

/** @summary 2 か月ほど続けたところ */
export const Default: Story = {};

/** @summary 広い画面 */
export const Wide: Story = { parameters: { frame: "w-160" } };

/** @summary まだ解いていない */
export const Empty: Story = { args: { days: undefined } };
