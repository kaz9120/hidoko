import type { Question } from "./questions";

/**
 * そこだけ抜くと意味が通らない説明。短いもの、助詞や途中の活用で終わるものは、続きが次の語と共通で、
 * 作品名で終わるものと「、お茶は…」が続くものは、言いさしになる。「その弟子で」は、誰の弟子かが消える。
 */
const INCOMPLETE =
	/^.{0,5}$|[をのにはがとでく強しえりきみ』」]$|から$|、[^、]{1,20}は|その|同じ|同作|これ|ほか|師に/;

const escapeRegExp = (text: string) =>
	text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * 間違えたときに並べる、選んだ答えの短い説明（note）と、正解についての残りの解説（rest）。
 * 解説は「Aは…、Bは…。」の形で誤答を説明しているので、そこから抜き出す。
 * うまく抜き出せない解説は、分けずにそのまま rest に入れる。
 */
export function contrast(
	{ explanation, distractors }: Pick<Question, "explanation" | "distractors">,
	chosen: string | null,
): { note?: string; rest: string } {
	const whole = { rest: explanation };
	if (chosen === null) return whole;
	const names = distractors.map(escapeRegExp).join("|");
	// 「Aは」で始まるところで切る。「AとBは」のような、まとめた説明は切らない
	const head = new RegExp(`^[「『]?(${names})[」』]?は、?(.+)$`);
	const notes = new Map<string, string>();
	const rest: string[] = [];
	for (const sentence of explanation.split(/(?<=。)/)) {
		const clauses = sentence
			.replace(/。$/, "")
			.split(new RegExp(`、(?=[「『]?(?:${names})[」』]?は)`))
			.map((clause) => head.exec(clause));
		if (clauses.every((m) => m !== null)) {
			for (const m of clauses) if (m) notes.set(m[1], m[2]);
		} else {
			rest.push(sentence);
		}
	}
	const note = notes.get(chosen);
	// 正解の説明が残らないときは、解説をそのまま見せるほうが分かる
	return note && !INCOMPLETE.test(note) && rest.length > 0
		? { note, rest: rest.join("") }
		: whole;
}
