import type { Copy } from "~/copy";

export type BioIconName =
	| "briefcase"
	| "megaphone"
	| "users"
	| "trophy"
	| "crown"
	| "tent"
	| "gamepad-2"
	| "plane"
	| "puzzle"
	| "heart";

export type BioKind = "work" | "community" | "background" | "likes";

export type BioPart = {
	kind: BioKind;
	icon: BioIconName;
	/** 文言は app/copy の about から引く */
	text: Exclude<keyof Copy["about"], BioKind>;
	tag?: string;
};

export const BIO_PARTS: BioPart[] = [
	{ kind: "work", icon: "briefcase", text: "role" },
	{ kind: "community", icon: "megaphone", text: "lineApi", tag: "#LINEDC" },
	{ kind: "community", icon: "users", text: "emOasis", tag: "#emoasis" },
	{ kind: "background", icon: "trophy", text: "shogiChampionship" },
	{ kind: "likes", icon: "heart", text: "swallows" },
	{ kind: "likes", icon: "crown", text: "shogi" },
	{ kind: "likes", icon: "tent", text: "camping" },
	{ kind: "likes", icon: "gamepad-2", text: "dqw" },
	{ kind: "likes", icon: "plane", text: "travel" },
	{ kind: "likes", icon: "puzzle", text: "puzzles" },
];

export const X_PROFILE_URL = "https://x.com/kyamamoto9120";
