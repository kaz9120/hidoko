import type { Copy } from "~/copy";

export type Tool = {
	/** 名前と説明は app/copy の projects から引く */
	id: keyof Copy["projects"];
	href: string;
	accent?: boolean;
};

export const TOOLS: Tool[] = [
	{
		id: "snapcrop",
		href: "https://snapcrop.y-kaz.com/",
		accent: true,
	},
	{
		id: "noteOgp",
		href: "https://note-ogp.y-kaz.com/",
	},
];
