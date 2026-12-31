import type { Decorator } from "@storybook/react-vite";
import { MemoryRouter } from "react-router";

/** 言語を URL から決める部品のための枠。parameters.path で英語の画面にできる */
export const withPage: Decorator = (Story, { parameters }) => (
	<MemoryRouter initialEntries={[parameters.path ?? "/"]}>
		<div className={parameters.frame}>
			<Story />
		</div>
	</MemoryRouter>
);
