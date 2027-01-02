import type { Meta, StoryObj } from "@storybook/react-vite";
import { Buzzer } from "./buzzer";

/**
 * 復習で、答えが浮かんだら押すボタン。押すと問題文が止まり、選択肢が出る。
 *
 * @summary 早押しのボタン
 */
const meta = {
	title: "quiz/Buzzer",
	component: Buzzer,
	args: { label: "わかった", onPress: () => {} },
} satisfies Meta<typeof Buzzer>;

export default meta;

/** @summary 押す前 */
export const Idle: StoryObj<typeof meta> = {};
