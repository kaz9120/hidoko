import type { Meta, StoryObj } from "@storybook/react-vite";
import { AnswerConstellation } from "./answer-constellation";

const ANSWERS = [
	"ドップラー効果",
	"奈良県",
	"紀貫之",
	"項羽",
	"昇華",
	"下田",
	"栓抜き",
	"国際司法裁判所と安全保障理事会",
	"フランス革命",
	"韓信",
];
const stars = ANSWERS.map((answer, i) => ({
	id: answer,
	answer,
	correct: i !== 6 && i !== 9,
}));

/**
 * 今回の答えが星になり、正解した分が 1 つの星座につながる。
 *
 * @summary 答えの星座
 */
const meta = {
	title: "quiz/AnswerConstellation",
	component: AnswerConstellation,
	args: { stars },
	parameters: { frame: "flex h-96 w-88 overflow-x-clip" },
} satisfies Meta<typeof AnswerConstellation>;

export default meta;

type Story = StoryObj<typeof meta>;

/** @summary 10 問のうち 8 問正解 */
export const Ten: Story = {};

/** @summary 解き直した 2 問 */
export const Two: Story = { args: { stars: stars.slice(5, 7) } };

/** @summary 名前を並べきれない数 */
export const Many: Story = {
	args: {
		stars: Array.from({ length: 50 }, (_, i) => ({
			id: String(i),
			answer: "",
			correct: i % 3 !== 0,
		})),
	},
};
