import type { Meta, StoryObj } from "@storybook/react-vite";
import { PLANS } from "../../workers/plans";
import { PlanView } from "./plan";

const MB = 1024 * 1024;

const meta = {
	title: "studio/Plan",
	component: PlanView,
	parameters: { frame: "w-[min(40rem,90vw)]" },
} satisfies Meta<typeof PlanView>;
export default meta;

type Story = StoryObj<typeof meta>;

export const Free: Story = {
	args: {
		detail: {
			plan: "free",
			used: { storage: 320 * MB, checks: 12 },
			limits: PLANS,
		},
	},
};

/** 作者だけのプラン。選べるプランは出さない */
export const Unlimited: Story = {
	args: {
		detail: {
			plan: "unlimited",
			used: { storage: 152 * MB, checks: 1204 },
			limits: PLANS,
		},
	},
};
