import type { Meta, StoryObj } from "@storybook/react-vite";
import type { Question } from "~/lib/questions";
import { AnswerCard } from "./answer-card";
import { MemorySteps } from "./memory-steps";

const question: Question = {
	id: "geo-history-001",
	genre: "geo-history",
	topic: "a",
	level: 1,
	question: "710年に都が移された平城京は、現在のどの都道府県にあったか。",
	answer: "奈良県",
	distractors: ["京都府", "大阪府", "滋賀県"],
	explanation:
		"元明天皇が藤原京から遷都した。京都府は平安京が置かれたところ、大阪府は難波宮が置かれたところ。",
	article: "平城京",
	evidence: "710年",
	related: ["平安京"],
};

/**
 * 答えたあとの面。合っていたかを印と色と言葉で先に知らせ、正解の言葉をいちばん大きく見せる。
 *
 * @summary 答えと解説
 */
const meta = {
	title: "quiz/AnswerCard",
	component: AnswerCard,
	args: { question, chosen: "奈良県" },
	parameters: { frame: "w-88" },
} satisfies Meta<typeof AnswerCard>;

export default meta;

type Story = StoryObj<typeof meta>;

/** @summary 正解した */
export const Correct: Story = {};

/** @summary 間違えた。選んだ答えと正解を並べる */
export const Wrong: Story = { args: { chosen: "京都府" } };

/** @summary 間違えた。選んだ答えの説明が解説にない */
export const WrongWithoutNote: Story = { args: { chosen: "滋賀県" } };

/** @summary 復習で、3 日ぶりに正解した */
export const Remembered: Story = {
	args: {
		last: { days: 3, correct: true },
		children: <MemorySteps days={3} done={2} next={7} />,
	},
};

/** @summary 「わからない」を押した */
export const DontKnow: Story = { args: { chosen: null } };

/** @summary 長い答え。文字を小さくして収める */
export const LongAnswer: Story = {
	args: {
		question: {
			...question,
			answer: "国の収入支出の決算を検査する、内閣から独立した機関",
		},
		chosen: null,
	},
};
