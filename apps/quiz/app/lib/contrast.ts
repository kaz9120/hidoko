import type { Question } from "./questions";

/**
 * そこだけ抜くと意味が通らない説明。短いもの、助詞や途中の活用で終わるものは、続きが次の語と共通で、
 * 作品名で終わるものと「、お茶は…」が続くものは、言いさしになる。「その弟子で」は、誰の弟子かが消える。
 */
const INCOMPLETE =
	/^.{0,5}$|[をのにはがとでく強しえりきみ』」]$|から$|、[^、]+は|^孫で|いずれも|どちらも|その|同じ|同作|これ|ほか|師に/;

/** 「裁判所が持ち」のように、助詞のあとの動詞が途中の活用で終わるもの。「桶狭間の戦い」や「人口が多い」は残す */
const CONTINUES =
	/[をとがにで][^のをとがにで、るうくすつぶむ]{1,6}[れびちめせけげぎてえい]$(?<!多い|近い|長い|ない|すい)/;

/** 名詞で終わる説明 */
const NOUN = /[\p{sc=Han}\p{sc=Kana}ーA-Za-z0-9）]。?$/u;
/** 「〜のこと」「〜を指す」のように、前の名詞にも同じ意味でかかる結び */
const SHARED = /こと$|もの$|など$|[指表]す$/;

/** 文の切れ目。「モーニング娘。を」や『…。』のように、名前の中にある「。」では切らない */
const SENTENCE = /(?<=。)(?![』」、はをがのにで])/;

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
	for (const sentence of explanation.split(SENTENCE)) {
		const clauses = sentence
			.replace(/。$/, "")
			.split(new RegExp(`、(?=[「『]?(?:${names})[」』]?は)`))
			.map((clause) => head.exec(clause));
		if (clauses.every((m) => m !== null)) {
			const last = clauses.at(-1)?.[2] ?? "";
			for (const m of clauses) {
				if (!m || INCOMPLETE.test(m[2]) || CONTINUES.test(m[2])) continue;
				// 「Aは白川、Bは黒川が設計した」の A のように、述語が最後にしかないと、何の説明か分からない
				if (NOUN.test(m[2]) && !NOUN.test(last) && !SHARED.test(last)) continue;
				notes.set(m[1], m[2]);
			}
		} else {
			rest.push(sentence);
		}
	}
	const note = notes.get(chosen);
	// 正解の説明が残らないときは、解説をそのまま見せるほうが分かる
	return note && rest.length > 0 ? { note, rest: rest.join("") } : whole;
}
