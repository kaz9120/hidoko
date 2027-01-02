import { fill } from "app-kit/copy";
import { useState } from "react";
import { useSearchParams } from "react-router";
import { Button, ToggleGroup, ToggleGroupItem } from "takibi-design-system";
import {
	GENRE_IDS,
	isExamGenreId,
	isGenreId,
	isTopicId,
	topicIdsOf,
} from "~/lib/genres";
import { useCopy } from "~/lib/locale";
import { isLevel, LEVELS, QUESTION_INDEX } from "~/lib/question-index";
import { hasUnseen } from "~/lib/quiz";
import { useStartQuiz } from "~/lib/quiz-actions";
import { pageMeta } from "~/lib/site";
import { progressStore, useHydrated } from "~/lib/store";

export const meta = pageMeta((copy) => copy.train);

const CHOICE =
	"break-keep min-h-[clamp(2.75rem,6.5dvh,3.5rem)] rounded-lg border border-line bg-surface-raised px-1 py-1 text-sm leading-tight text-fg hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-focus aria-pressed:border-brand aria-pressed:bg-brand-soft aria-pressed:font-semibold aria-pressed:text-brand";

const COUNTS = [10, 20, 50];

export default function Train() {
	const { genres, shell, train } = useCopy();
	const { start, pending } = useStartQuiz();
	const [params, setParams] = useSearchParams();
	// prerender の HTML には検索部がないので、hydration のあとに読む
	const hydrated = useHydrated();
	const genreParam = hydrated ? params.get("genre") : null;
	const topicParam = hydrated ? params.get("topic") : null;
	const levelParam = hydrated ? Number(params.get("level")) : 0;
	const genre = isGenreId(genreParam) ? genreParam : undefined;
	const topic = genre && isTopicId(topicParam) ? topicParam : undefined;
	const [count, setCount] = useState(COUNTS[0]);

	// 1 回分に足りない難易度は選べない。ジャンルを移って足りなくなったら、すべてに戻す
	const levels = LEVELS.filter(
		(level) =>
			QUESTION_INDEX.filter(
				(q) =>
					q.level === level &&
					(genre ? q.genre === genre : isExamGenreId(q.genre)) &&
					(!topic || q.topic === topic),
			).length >= COUNTS[0],
	);
	const level =
		isLevel(levelParam) && levels.includes(levelParam) ? levelParam : undefined;

	const progress = progressStore.use();
	// 新しい問題がなくなったら、同じ問題に戻ることをボタンの言葉で知らせる
	const isFinished = !hasUnseen(
		{ genre, topic, level },
		QUESTION_INDEX,
		progress,
	);

	const select = (next: { genre?: string; topic?: string; level?: number }) =>
		setParams(
			Object.entries({ level: levelParam, ...next }).flatMap(([key, value]) =>
				value ? [[key, String(value)] as [string, string]] : [],
			),
			{ replace: true, preventScrollReset: true },
		);

	return (
		<div className="flex flex-1 flex-col gap-[clamp(0.75rem,3dvh,1.5rem)] sm:gap-8">
			<h1 className="sr-only">{shell.practice}</h1>

			<section aria-label={train.subject}>
				<div className="grid grid-cols-3 gap-1.5 sm:grid-cols-4 sm:gap-2">
					<button
						aria-pressed={!genre}
						className={CHOICE}
						onClick={() => select({})}
						type="button"
					>
						{train.all}
					</button>
					{GENRE_IDS.map((id) => (
						<button
							aria-pressed={id === genre}
							className={CHOICE}
							key={id}
							onClick={() => select({ genre: id })}
							type="button"
						>
							{genres[id].name}
						</button>
					))}
				</div>
			</section>

			{genre && (
				<section aria-label={train.topic}>
					<div className="grid grid-cols-3 gap-1.5 sm:gap-2">
						<button
							aria-pressed={!topic}
							className={CHOICE}
							onClick={() => select({ genre })}
							type="button"
						>
							{train.all}
						</button>
						{topicIdsOf(genre).map((id) => (
							<button
								aria-pressed={id === topic}
								className={CHOICE}
								key={id}
								onClick={() => select({ genre, topic: id })}
								type="button"
							>
								{genres[genre][id]}
							</button>
						))}
					</div>
				</section>
			)}

			{/* 始めるボタンは、親指の届く下の端に置く。広い画面では、選んだもののすぐ下に置く */}
			<div className="mt-auto flex flex-col gap-3 pb-2 sm:mt-0">
				<ToggleGroup
					aria-label={train.level}
					className="w-full"
					onValueChange={(v) => {
						if (v[0]) select({ genre, topic, level: Number(v[0]) });
					}}
					size="lg"
					value={[String(level ?? 0)]}
					variant="segmented"
				>
					<ToggleGroupItem className="flex-1" value="0">
						{train.all}
					</ToggleGroupItem>
					{LEVELS.map((n) => (
						<ToggleGroupItem
							className="flex-1"
							disabled={!levels.includes(n)}
							key={n}
							value={String(n)}
						>
							{train[`level${n}`]}
						</ToggleGroupItem>
					))}
				</ToggleGroup>

				<div className="flex items-center gap-3">
					<ToggleGroup
						aria-label={train.count}
						onValueChange={(v) => {
							if (v[0]) setCount(Number(v[0]));
						}}
						size="lg"
						value={[String(count)]}
						variant="segmented"
					>
						{COUNTS.map((n) => (
							<ToggleGroupItem key={n} value={String(n)}>
								{fill(train.countOption, { count: n })}
							</ToggleGroupItem>
						))}
					</ToggleGroup>

					<Button
						className="h-13 flex-1 font-semibold text-lg"
						disabled={pending}
						onClick={() => start({ mode: "train", genre, topic, level, count })}
						size="lg"
					>
						{isFinished ? train.again : train.start}
					</Button>
				</div>
			</div>
		</div>
	);
}
