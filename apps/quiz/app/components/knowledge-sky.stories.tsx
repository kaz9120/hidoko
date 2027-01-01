import type { Meta, StoryObj } from "@storybook/react-vite";
import { QUESTION_INDEX } from "~/lib/question-index";
import { KnowledgeSky } from "./knowledge-sky";

const answered = (every: number) =>
	Object.fromEntries(
		QUESTION_INDEX.filter((_, i) => i % every === 0).map(({ id }) => [
			id,
			{ seen: 1, correct: 1, streak: 1, missed: false, lastAt: 0 },
		]),
	);

/**
 * 解いた問題で育つ、ホームの背景。夜は星空、昼は木立になる。
 *
 * @summary 星空と木立
 */
const meta = {
	title: "quiz/KnowledgeSky",
	component: KnowledgeSky,
	args: { records: answered(3), className: "inset-0 size-full" },
	parameters: { frame: "relative h-96 w-96" },
} satisfies Meta<typeof KnowledgeSky>;

export default meta;

type Story = StoryObj<typeof meta>;

/** @summary 夜の星空 */
export const Night: Story = {};

/** @summary 昼の木立 */
export const Day: Story = { globals: { theme: "light" } };

/** @summary まだ解いていないときの昼 */
export const FirstDay: Story = {
	args: { records: {} },
	globals: { theme: "light" },
};
