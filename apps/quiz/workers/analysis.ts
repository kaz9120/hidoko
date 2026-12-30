// 成績を、AI アシスタントが学習の相談に使える形にまとめる。計算は画面と同じ関数を使い、数字を食い違わせない。

import type { StudyState } from "../app/lib/changes";
import { DEFAULT_GOAL, forecast } from "../app/lib/coach";
import { EXAM } from "../app/lib/exam";
import {
	GENRES,
	type GenreId,
	genreById,
	type TopicId,
	topicIdsOf,
} from "../app/lib/genres";
import {
	type AnswerRecord,
	accuracy,
	dueAt,
	firstTryCorrect,
	MODE_LABELS,
	smoothedAccuracy,
	tally,
} from "../app/lib/progress";
import { metaById, QUESTION_INDEX } from "../app/lib/question-index";
import { loadQuestions } from "../app/lib/questions";
import { examShare } from "../app/lib/trends";

const DAY = 24 * 60 * 60 * 1000;
const JST_OFFSET = 9 * 60 * 60 * 1000;

/** 日本時間の日付。解いた日は端末の時刻で残るので、日本で使う前提でそろえる */
const jstDay = (time: number) =>
	new Date(time + JST_OFFSET).toISOString().slice(0, 10);

const daysBetween = (from: string, to: string) =>
	Math.round((Date.parse(to) - Date.parse(from)) / DAY);

const addDays = (day: string, n: number) =>
	new Date(Date.parse(day) + n * DAY).toISOString().slice(0, 10);

const round1 = (n: number) => Math.round(n * 10) / 10;

/** 0〜100 の百分率。まだなければ null */
const percent = (rate: number | undefined) =>
	rate === undefined ? null : round1(rate * 100);

const percentOf = (t: { seen: number; correct: number }) =>
	percent(accuracy(t));

interface Scope {
	genre?: GenreId;
	topic?: TopicId;
}

const inScope =
	({ genre, topic }: Scope) =>
	(q: { genre: GenreId; topic: TopicId }) =>
		(!genre || q.genre === genre) && (!topic || q.topic === topic);

/** 収録している問題の記録だけを、問題の分野と組にして返す */
const recordsOf = (state: StudyState) =>
	Object.entries(state.progress.records).flatMap(([id, record]) => {
		const meta = metaById(id);
		return meta ? [{ ...meta, record }] : [];
	});

const lastAnswerOf = (records: { record: AnswerRecord }[]) =>
	records.reduce((max, { record }) => Math.max(max, record.lastAt), 0);

/** 期間の 1 日ごとの解答数。解いていない日は 0 */
function daily(state: StudyState, today: string, count: number) {
	return Array.from({ length: count }, (_, i) => {
		const day = addDays(today, i - count + 1);
		const { seen, correct } = state.progress.days?.[day] ?? {
			seen: 0,
			correct: 0,
		};
		return { day, seen, correct };
	});
}

/** 続けて解いた日数。今日まだ解いていなければ、昨日までを数える */
function streakDays(state: StudyState, today: string) {
	const isActive = (day: string) => (state.progress.days?.[day]?.seen ?? 0) > 0;
	let day = isActive(today) ? today : addDays(today, -1);
	let count = 0;
	for (; isActive(day); day = addDays(day, -1)) count += 1;
	return count;
}

export function overview(state: StudyState, now: number) {
	const { progress } = state;
	const goal = state.goal ?? DEFAULT_GOAL;
	const today = jstDay(now);
	const records = recordsOf(state);
	const { total, margin, genres } = forecast(QUESTION_INDEX, progress, goal);
	const all = tally(QUESTION_INDEX, progress);
	const week = daily(state, today, 7);
	const lastAt = lastAnswerOf(records);
	const dueWithin = (time: number) =>
		records.filter(({ record }) => (dueAt(record) ?? Infinity) <= time).length;

	return {
		today,
		lastAnsweredOn: lastAt ? jstDay(lastAt) : null,
		exam: {
			date: goal.examDate,
			daysLeft: daysBetween(today, goal.examDate),
			passLine: { total: EXAM.passTotal, perGenre: EXAM.passPerGenre },
			maxScore: { total: EXAM.questions, perGenre: EXAM.perGenre },
		},
		goal: {
			// 決めていなければ、アプリの初めの値で計算している
			isSetByUser: state.goal !== null,
			score: goal.target,
			questionsPerDay: goal.daily,
		},
		forecast: {
			score: Math.round(total),
			margin: Math.round(margin),
			pointsToGoal: Math.max(0, Math.round(goal.target - total)),
			usesPreviousExam: goal.baseline !== undefined,
			genres: genres.map((g) => ({
				genre: genreById(g.genre).name,
				score: round1(g.score),
				goal: round1(g.target),
				pointsToGoal: round1(Math.max(0, g.target - g.score)),
				previousExamScore: goal.baseline?.[g.genre] ?? null,
				questionsTried: g.seen,
			})),
		},
		pace: {
			answeredToday: week[6].seen,
			answeredLast7Days: week.reduce((sum, d) => sum + d.seen, 0),
			activeDaysLast7Days: week.filter((d) => d.seen > 0).length,
			streakDays: streakDays(state, today),
		},
		review: {
			dueNow: dueWithin(now),
			dueWithin7Days: dueWithin(now + 7 * DAY),
		},
		coverage: {
			triedQuestions: all.covered,
			totalQuestions: all.total,
			accuracyPercent: percentOf(all),
		},
	};
}

/** 分野ごとの成績を、点を伸ばせる余地の大きい順に並べる */
export function topics(
	state: StudyState,
	now: number,
	origin: string,
	{ genre, limit }: { genre?: GenreId; limit: number },
) {
	const records = recordsOf(state);
	const rows = GENRES.filter((g) => !genre || g.id === genre).flatMap((g) =>
		topicIdsOf(g.id).map((topic) => {
			const scope = inScope({ genre: g.id, topic });
			const t = tally(QUESTION_INDEX.filter(scope), state.progress);
			const mine = records.filter(scope).map(({ record }) => record);
			const share = examShare(g.id, topic);
			return {
				genre: g.name,
				genreId: g.id,
				topic: g.topics[topic],
				topicId: topic,
				// 時事は本番の領域に散って出るので、出題の割合を持たない
				examSharePercent: share > 0 ? percent(share) : null,
				accuracyPercent: percentOf(t),
				firstTryAccuracyPercent: percentOf({
					seen: mine.length,
					correct: mine.filter(firstTryCorrect).length,
				}),
				answers: t.seen,
				triedQuestions: t.covered,
				totalQuestions: t.total,
				reviewDue: mine.filter((r) => (dueAt(r) ?? Infinity) <= now).length,
				/** 本番 500 問のうち、落としそうな問題の数の見積もり */
				expectedPointsLost: round1(
					share * (1 - smoothedAccuracy(t)) * EXAM.questions,
				),
				practiceUrl: `${origin}/train?genre=${g.id}&topic=${topic}`,
			};
		}),
	);
	return {
		topics: rows
			.sort((a, b) => b.expectedPointsLost - a.expectedPointsLost)
			.slice(0, limit),
		totalTopics: rows.length,
	};
}

export function trend(
	state: StudyState,
	now: number,
	{ days, unit }: { days: number; unit: "day" | "week" },
) {
	const size = unit === "week" ? 7 : 1;
	// 週で区切るときは、端数の週を作らないように期間を切り上げる
	const list = daily(state, jstDay(now), Math.ceil(days / size) * size);
	const points = [];
	for (let i = 0; i < list.length; i += size) {
		const part = list.slice(i, i + size);
		const seen = part.reduce((sum, d) => sum + d.seen, 0);
		const correct = part.reduce((sum, d) => sum + d.correct, 0);
		points.push({
			from: part[0].day,
			to: part[part.length - 1].day,
			answers: seen,
			correct,
			accuracyPercent: percentOf({ seen, correct }),
		});
	}
	const recorded = Object.keys(state.progress.days ?? {}).sort();
	return {
		unit,
		// これより前は、日ごとの数を残していない
		dailyRecordsSince: recorded[0] ?? null,
		points,
		recentSessions: state.progress.sessions.slice(0, 20).map((s) => ({
			on: jstDay(s.at),
			mode: MODE_LABELS[s.mode],
			total: s.total,
			correct: s.correct,
			accuracyPercent: percentOf({ seen: s.total, correct: s.correct }),
		})),
	};
}

export function reviews(state: StudyState, now: number, origin: string) {
	const today = jstDay(now);
	const queue = recordsOf(state).flatMap((r) => {
		const due = dueAt(r.record);
		return due === undefined ? [] : [{ ...r, due }];
	});
	const dueNow = queue.filter((r) => r.due <= now);
	const overdueDays = dueNow.map((r) => daysBetween(jstDay(r.due), today));
	return {
		dueNow: dueNow.length,
		overdue7DaysOrMore: overdueDays.filter((d) => d >= 7).length,
		oldestOverdueDays: Math.max(0, ...overdueDays),
		dueByGenre: GENRES.map((g) => ({
			genre: g.name,
			genreId: g.id,
			due: dueNow.filter((r) => r.genre === g.id).length,
		}))
			.filter((g) => g.due > 0)
			.sort((a, b) => b.due - a.due),
		// 今日の分は、これから時期が来るものだけを数える
		upcoming: Array.from({ length: 14 }, (_, i) => {
			const day = addDays(today, i);
			return {
				day,
				due: queue.filter((r) => r.due > now && jstDay(r.due) === day).length,
			};
		}),
		everMissed: queue.length,
		notYetCorrectedSinceMiss: queue.filter((r) => r.record.streak === 0).length,
		reviewUrl: `${origin}/review`,
	};
}

/** 間違えたことのある問題を、いま間違えたままのもの、間違えた回数の多いものから返す */
export async function missedQuestions(
	state: StudyState,
	now: number,
	origin: string,
	{ limit, onlyDue, ...scope }: Scope & { limit: number; onlyDue: boolean },
) {
	const missed = recordsOf(state)
		.filter(inScope(scope))
		.filter(({ record }) => {
			const due = dueAt(record);
			return due !== undefined && (!onlyDue || due <= now);
		})
		.sort(
			({ record: a }, { record: b }) =>
				Number(a.streak > 0) - Number(b.streak > 0) ||
				b.seen - b.correct - (a.seen - a.correct) ||
				b.lastAt - a.lastAt,
		);
	const shown = new Map(missed.slice(0, limit).map((m) => [m.id, m.record]));
	const questions = await loadQuestions([...shown.keys()]);
	return {
		matched: missed.length,
		questions: questions.flatMap((q) => {
			const record = shown.get(q.id);
			if (!record) return [];
			const genre = genreById(q.genre);
			return {
				genre: genre.name,
				topic: genre.topics[q.topic],
				question: q.question,
				...(q.image
					? {
							image: {
								description: q.image.alt,
								url: `${origin}/images/${q.id}.webp`,
							},
						}
					: {}),
				answer: q.answer,
				distractors: q.distractors,
				explanation: q.explanation,
				wikipediaArticle: q.article,
				timesAnswered: record.seen,
				timesMissed: record.seen - record.correct,
				correctInARow: record.streak,
				lastAnsweredOn: jstDay(record.lastAt),
				nextReviewOn: jstDay(dueAt(record) ?? now),
			};
		}),
	};
}
