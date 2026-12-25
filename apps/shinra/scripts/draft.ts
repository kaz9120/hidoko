/**
 * 問題の下書きを調べ、問題データに足す。下書きは .drafts/<ジャンル>[.<名前>].txt に置く。
 *
 *   bun scripts/draft.ts topics                       分野の記号と、今ある問題の数を出す
 *   bun scripts/draft.ts check <ジャンル>.txt [--past 過去問のフォルダ] [--offline]
 *   bun scripts/draft.ts import <ジャンル>.txt          問題データの末尾に足し、下書きを imported/ へ移す
 *
 * check が調べること: 列の数、分野と難しさの値、選択肢の重複、字数、答えが設問に出ていないか、
 * ほかの問題や下書きとの重複、過去問との近さ、出典の記事と根拠の語句。
 */
import {
	existsSync,
	mkdirSync,
	readdirSync,
	readFileSync,
	renameSync,
} from "node:fs";
import { basename, join } from "node:path";
import { parseArgs } from "node:util";
import { GENRES, isGenreId, topicIdsOf } from "../app/lib/genres";
import {
	DRAFT_DIR,
	type Draft,
	parseDraft,
	readAll,
	readGenre,
	type StoredQuestion,
	writeGenre,
} from "./question-files";
import { checkSources } from "./wikipedia";

const { values: flags, positionals } = parseArgs({
	allowPositionals: true,
	options: {
		past: { type: "string" },
		offline: { type: "boolean", default: false },
	},
});
const [command, file] = positionals;

const genreOf = (path: string) => basename(path).split(".")[0];

const compact = (s: string) =>
	s.replace(
		/[「」『』、。？\s（）]|次のうち|どれか|何か|誰か|どこか|という|である/g,
		"",
	);
const bigrams = (s: string) => {
	const t = compact(s);
	return new Set(
		Array.from({ length: Math.max(0, t.length - 1) }, (_, i) =>
			t.slice(i, i + 2),
		),
	);
};
const shared = (a: Set<string>, b: Set<string>) =>
	[...a].filter((x) => b.has(x)).length;

interface Known {
	label: string;
	question: string;
	answer: string;
	article: string;
	grams: Set<string>;
}

const known = (
	label: string,
	q: Pick<StoredQuestion, "question" | "answer" | "article">,
): Known => ({
	label,
	question: q.question,
	answer: compact(q.answer),
	article: q.article,
	grams: bigrams(q.question),
});

function duplicateOf(draft: Draft, others: Known[]) {
	const me = known("", draft);
	return others.filter((o) => {
		const overlap =
			shared(me.grams, o.grams) /
			Math.max(1, Math.min(me.grams.size, o.grams.size));
		// 文が近いか、答えが同じで問う内容も近いものを挙げる。最後は人か AI が見て決める
		return (
			overlap > 0.8 ||
			(me.answer === o.answer && (overlap > 0.3 || me.article === o.article))
		);
	});
}

function pastQuestions(dir: string) {
	const data = join(dir, "data");
	return readdirSync(data)
		.filter((f) => f.endsWith(".json"))
		.flatMap((f) => {
			const { year, questions } = JSON.parse(
				readFileSync(join(data, f), "utf8"),
			) as {
				year: number;
				questions: { number: number; question_text: string }[];
			};
			return questions.map((q) => ({
				label: `${year}年 問${q.number}`,
				text: q.question_text,
				grams: bigrams(q.question_text),
			}));
		});
}

function resolveDraft(name: string | undefined) {
	const path = name && join(DRAFT_DIR, basename(name));
	if (!path || !existsSync(path)) {
		console.error(`下書きがありません: ${path ?? "(ファイル名を指定する)"}`);
		process.exit(1);
	}
	const genre = genreOf(path);
	if (!isGenreId(genre)) {
		console.error(`ジャンルの id で始まるファイル名にする: ${genre}`);
		process.exit(1);
	}
	return { path, genre };
}

async function check(name: string | undefined) {
	const { path, genre } = resolveDraft(name);
	const { drafts, problems } = parseDraft(path, genre);
	const topics: string[] = topicIdsOf(genre);

	const others: Known[] = [
		...readAll().map((q) => known(q.id, q)),
		...readdirSync(DRAFT_DIR)
			.filter((f) => f.endsWith(".txt") && f !== basename(path))
			.flatMap((f) =>
				parseDraft(join(DRAFT_DIR, f), genreOf(f)).drafts.map((d) =>
					known(`${f} ${d.line}行`, d),
				),
			),
	];
	const past = flags.past ? pastQuestions(flags.past) : [];

	for (const d of drafts) {
		const report = (text: string) => problems.push(`${d.line}行: ${text}`);
		if (!topics.includes(d.topic)) report(`分野が ${topics.join("")} でない`);
		if (![1, 2, 3].includes(d.level)) report("難しさが 1〜3 でない");
		if (new Set([d.answer, ...d.distractors]).size !== 4)
			report("選択肢が重複している");
		if (d.answer.length > 1 && d.question.includes(d.answer))
			report("答えが設問に出ている");
		if (d.question.length > 80) report(`設問が長い（${d.question.length} 字）`);
		if (d.explanation.length < 30 || d.explanation.length > 130)
			report(`解説が ${d.explanation.length} 字（40〜110 字が目安）`);
		for (const o of duplicateOf(d, [
			...others,
			...drafts
				.filter((x) => x.line < d.line)
				.map((x) => known(`${x.line}行`, x)),
		]))
			report(`重複の疑い ${o.label}「${o.question}」`);
		const grams = bigrams(d.question);
		for (const p of past) {
			const union = new Set([...grams, ...p.grams]).size;
			if (p.grams.size > 5 && shared(grams, p.grams) / union > 0.55)
				report(`過去問に近い ${p.label}「${p.text}」`);
		}
	}

	if (!flags.offline) {
		for (const { item, problems: found } of await checkSources(drafts))
			problems.push(...found.map((p) => `${item.line}行: ${p}`));
	}

	const counts = topics.map(
		(t) => `${t}=${drafts.filter((d) => d.topic === t).length}`,
	);
	const levels = [1, 2, 3].map(
		(l) => `${l}=${drafts.filter((d) => d.level === l).length}`,
	);
	console.log(problems.join("\n"));
	console.log(
		`${drafts.length} 問（分野 ${counts.join(" ")} / 難しさ ${levels.join(" ")}）、指摘 ${problems.length} 件`,
	);
	return problems.length;
}

function importDraft(name: string | undefined) {
	const { path, genre } = resolveDraft(name);
	const { drafts, problems } = parseDraft(path, genre);
	if (problems.length > 0) {
		console.error(problems.join("\n"));
		process.exit(1);
	}
	const questions = readGenre(genre);
	for (const { genre: _g, line: _l, source: _s, ...q } of drafts) {
		questions.push({
			id: `${genre}-${String(questions.length + 1).padStart(3, "0")}`,
			...q,
		});
	}
	writeGenre(genre, questions);
	mkdirSync(join(DRAFT_DIR, "imported"), { recursive: true });
	renameSync(
		path,
		join(DRAFT_DIR, "imported", `${Date.now()}-${basename(path)}`),
	);
	console.log(
		`${genre}: ${drafts.length} 問を足し、${questions.length} 問になった`,
	);
}

if (command === "topics") {
	for (const g of GENRES) {
		const questions = readGenre(g.id);
		console.log(`${g.id}（${g.name}）${questions.length} 問`);
		for (const t of topicIdsOf(g.id))
			console.log(
				`  ${t} ${g.topics[t]}: ${questions.filter((q) => q.topic === t).length} 問`,
			);
	}
} else if (command === "check") {
	process.exit((await check(file)) > 0 ? 1 : 0);
} else if (command === "import") {
	importDraft(file);
} else {
	console.error("使い方は、このファイルの先頭にあります。");
	process.exit(1);
}
