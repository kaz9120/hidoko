import type { Copy } from "~/copy";
import himawari from "~/images/project-himawari.webp";
import noteOgp from "~/images/project-note-ogp.webp";
import quiz from "~/images/project-quiz.webp";
import snapcrop from "~/images/project-snapcrop.webp";

export type Project = {
	/** 名前と説明は app/copy の projects から引く */
	id: keyof Copy["projects"];
	href: string;
	image: string;
};

/** 先頭の 1 件を大きく出す */
export const PROJECTS: Project[] = [
	{
		id: "himawari",
		href: "https://note.com/kyamamoto9120/n/n8e50f15a69e0",
		image: himawari,
	},
	{ id: "quiz", href: "https://quiz.y-kaz.com/", image: quiz },
	{ id: "snapcrop", href: "https://snapcrop.y-kaz.com/", image: snapcrop },
	{ id: "noteOgp", href: "https://note-ogp.y-kaz.com/", image: noteOgp },
];
