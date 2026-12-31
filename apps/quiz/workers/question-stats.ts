import type { AnswerStat } from "../app/lib/answer-stats";
import type { Env } from "./types";

/**
 * 1 日に数える解答の上限。D1 の書き込みの無料枠（1 日 10 万行）はアカウント全体で共通なので、
 * いたずらで大量に送られても、hidoko-id のログインが止まらないようにする。
 */
export const MAX_ANSWERS_PER_DAY = 20_000;

const TODAY = "date('now', '+9 hours')";

/** 解答を、問題ごとの数に足す。1 件ずつの解答は残さない */
export async function addAnswers(env: Env, answers: AnswerStat[]) {
	await env.QUESTION_STATS.batch([
		env.QUESTION_STATS.prepare(
			`INSERT INTO question_stats
				(question_id, version, since, first_total, first_correct, repeat_total, repeat_correct)
			SELECT
				value ->> 'id', value ->> 'version', ${TODAY},
				value ->> 'first', (value ->> 'first') AND (value ->> 'correct'),
				NOT (value ->> 'first'), NOT (value ->> 'first') AND (value ->> 'correct')
			FROM json_each(?1)
			WHERE coalesce((SELECT answers FROM answer_days WHERE day = ${TODAY}), 0) < ?2
			ON CONFLICT (question_id, version) DO UPDATE SET
				first_total = first_total + excluded.first_total,
				first_correct = first_correct + excluded.first_correct,
				repeat_total = repeat_total + excluded.repeat_total,
				repeat_correct = repeat_correct + excluded.repeat_correct`,
		).bind(JSON.stringify(answers), MAX_ANSWERS_PER_DAY),
		// 上の文が今日の数を見るので、足すのはあと
		env.QUESTION_STATS.prepare(
			`INSERT INTO answer_days (day, answers) VALUES (${TODAY}, ?1)
			ON CONFLICT (day) DO UPDATE SET answers = answers + excluded.answers
			WHERE answers < ?2`,
		).bind(answers.length, MAX_ANSWERS_PER_DAY),
	]);
}
