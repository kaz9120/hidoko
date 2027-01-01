import type { Meta, StoryObj } from "@storybook/react-vite";
import { applyAnswer, EMPTY_PROGRESS } from "~/lib/progress";
import { QUESTION_INDEX } from "~/lib/question-index";
import { GenreAccuracy } from "./genre-accuracy";

// ジャンルと分野によって、正答率がばらつく成績
const progress = QUESTION_INDEX.filter((_, i) => i % 9 === 0).reduce(
	(p, q, i) =>
		applyAnswer(p, q.id, (i * 7 + q.topic.charCodeAt(0) * 5) % 11 > 3, 1),
	EMPTY_PROGRESS,
);

/**
 * 難易度とジャンルごとの正答率。難易度を押すと、下のジャンルがその難易度だけになる。
 * マスの 1 つが 1 分野で、行を開くと名前と数字が出る。
 *
 * @summary 難易度とジャンルごとの正答率
 */
const meta = {
	title: "quiz/GenreAccuracy",
	component: GenreAccuracy,
	parameters: { frame: "w-80" },
	args: { progress },
} satisfies Meta<typeof GenreAccuracy>;

export default meta;

type Story = StoryObj<typeof meta>;

/** @summary 1 つを開いたところ */
export const Default: Story = {
	play: async ({ canvasElement }) => {
		canvasElement.querySelector("details")?.setAttribute("open", "");
	},
};

/** @summary 基礎だけに絞ったところ */
export const Basic: Story = {
	play: async ({ canvasElement }) => {
		canvasElement.querySelectorAll("button")[1]?.click();
	},
};

/** @summary まだ解いていない */
export const Empty: Story = { args: { progress: EMPTY_PROGRESS } };
