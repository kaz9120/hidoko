import type { Meta, StoryObj } from "@storybook/react-vite";
import type { Question } from "~/lib/questions";
import { QuestionCard } from "./question-card";
import { withPage } from "./story-page";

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
 * 設問と 4 つの選択肢。答える前、模試で選んだところ、答え合わせのあとの 3 つの見え方がある。
 *
 * @summary 設問と選択肢
 */
const meta = {
	title: "quiz/QuestionCard",
	component: QuestionCard,
	decorators: [withPage],
	args: {
		question,
		options: ["京都府", "奈良県", "大阪府", "滋賀県"],
		chosen: undefined,
		revealed: false,
		bookmarked: false,
		onChoose: () => {},
		onToggleBookmark: () => {},
	},
} satisfies Meta<typeof QuestionCard>;

export default meta;

type Story = StoryObj<typeof meta>;

/** @summary 答える前 */
export const Idle: Story = {};

/** @summary 模試で選んだところ（正誤は出さない） */
export const Chosen: Story = { args: { chosen: "京都府" } };

/** @summary 正解した */
export const Correct: Story = { args: { chosen: "奈良県", revealed: true } };

/** @summary 間違えた */
export const Wrong: Story = {
	args: { chosen: "京都府", revealed: true, bookmarked: true },
};
