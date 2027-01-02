import type { Copy } from "~/copy";

export const X_URL = "https://x.com/kyamamoto9120";
export const EM_OASIS_URL = "https://emoasis.connpass.com/";

/** 自己紹介の下に並べる、好きなもの。文言は app/copy の about.likes から引く */
export const LIKES: (keyof Copy["about"]["likes"])[] = [
	"camping",
	"shogi",
	"swallows",
	"dqw",
	"travel",
	"puzzles",
];
