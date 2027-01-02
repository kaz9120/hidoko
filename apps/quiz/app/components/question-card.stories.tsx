import type { Meta, StoryObj } from "@storybook/react-vite";
import type { Question } from "~/lib/questions";
import { QuestionCard } from "./question-card";

const question: Question = {
	id: "geo-history-001",
	genre: "geo-history",
	topic: "a",
	level: 1,
	question: "710年に都が移された平城京は、現在のどの都道府県にあったか。",
	answer: "奈良県",
	distractors: ["京都府", "大阪府", "滋賀県"],
	explanation: "元明天皇が藤原京から遷都した。",
	article: "平城京",
	evidence: "710年",
	related: ["平安京"],
};

/**
 * 設問と 4 つの選択肢。模試では、選んだあとも答え合わせまでこの見え方が続く。
 *
 * @summary 設問と選択肢
 */
const meta = {
	title: "quiz/QuestionCard",
	component: QuestionCard,
	args: {
		question,
		options: ["京都府", "奈良県", "大阪府", "滋賀県"],
		chosen: undefined,
		onChoose: () => {},
	},
	parameters: { frame: "w-88" },
} satisfies Meta<typeof QuestionCard>;

export default meta;

type Story = StoryObj<typeof meta>;

/** @summary 答える前 */
export const Idle: Story = {};

/** @summary 復習で、選択肢を見る前に思い出す間 */
export const Recalling: Story = {
	args: { isRecalling: true, last: { days: 1, correct: false } },
};

/** @summary 模試で選んだところ（正誤は出さない） */
export const Chosen: Story = { args: { chosen: "京都府" } };
