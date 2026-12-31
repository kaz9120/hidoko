import { getCopy } from "../app/copy";

/** 再生する画面の文言。読む人のブラウザの言語に合わせる */
export const copy = getCopy(
	navigator.language.startsWith("ja") ? "ja" : "en",
).player;
