import { fill } from "app-kit/copy";
import { useState } from "react";
import { useSearchParams } from "react-router";
import { Button, ToggleGroup, ToggleGroupItem } from "takibi-design-system";
import { percent, ShareBar } from "~/components/share-bar";
import {
	GENRE_IDS,
	isExamGenreId,
	isGenreId,
	isTopicId,
	topicIdsOf,
} from "~/lib/genres";
import { useCopy } from "~/lib/locale";
import { accuracy, tally } from "~/lib/progress";
import { QUESTION_INDEX } from "~/lib/question-index";
import { useStartQuiz } from "~/lib/quiz-actions";
import { pageMeta } from "~/lib/site";
import { progressStore, useHydrated } from "~/lib/store";
import { SHARE_AXIS_MAX, topicTrends } from "~/lib/trends";

export const meta = pageMeta((copy) => copy.train);

const CHOICE =
	"min-h-11 rounded-lg border border-line bg-surface-raised px-3 py-2 text-sm text-fg transition-colors duration-(--duration-fast) ease-standard hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-focus aria-pressed:border-brand aria-pressed:bg-brand-soft aria-pressed:font-semibold aria-pressed:text-brand";

const COUNTS = [10, 20, 50];

export default function Train() {
	const { genres, train, common } = useCopy();
	const { start, pending } = useStartQuiz();
	const progress = progressStore.use();
	const [params, setParams] = useSearchParams();
	// prerender の HTML には検索部がないので、hydration のあとに読む
	const hydrated = useHydrated();
	const genreParam = hydrated ? params.get("genre") : null;
	const topicParam = hydrated ? params.get("topic") : null;
	const genreId = isGenreId(genreParam) ? genreParam : GENRE_IDS[0];
	const topic = isTopicId(topicParam) ? topicParam : undefined;
	const [count, setCount] = useState(COUNTS[0]);

	const genre = genres[genreId];
	const trends = isExamGenreId(genreId) ? topicTrends(genreId) : undefined;
	const pool = QUESTION_INDEX.filter(
		(q) => q.genre === genreId && (!topic || q.topic === topic),
	);

	const select = (next: Record<string, string>) =>
		setParams(next, { replace: true, preventScrollReset: true });

	return (
		<div className="flex flex-col gap-8">
			<h1 className="font-semibold text-2xl text-fg-strong">{train.page}</h1>

			<section className="flex flex-col gap-3">
				<h2 className="font-semibold text-base text-fg-strong">
					{train.subject}
				</h2>
				<div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
					{GENRE_IDS.map((id) => (
						<button
							aria-pressed={id === genreId}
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

			<section className="flex flex-col gap-3">
				<h2 className="font-semibold text-base text-fg-strong">
					{train.topic}
				</h2>
				<div className="flex flex-wrap gap-2">
					<button
						aria-pressed={!topic}
						className={CHOICE}
						onClick={() => select({ genre: genreId })}
						type="button"
					>
						{train.all}
					</button>
					{topicIdsOf(genreId).map((id) => (
						<button
							aria-pressed={id === topic}
							className={CHOICE}
							key={id}
							onClick={() => select({ genre: genreId, topic: id })}
							type="button"
						>
							{genre[id]}
						</button>
					))}
				</div>
			</section>

			<section className="flex flex-col gap-3">
				<h2 className="font-semibold text-base text-fg-strong">
					{train.count}
				</h2>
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
			</section>

			<Button
				disabled={pending}
				onClick={() => start({ mode: "train", genre: genreId, topic, count })}
				size="lg"
			>
				{fill(train.start, {
					name: genre[topic ?? "name"],
					count: Math.min(count, pool.length),
				})}
			</Button>

			{trends && (
				<section className="flex flex-col gap-4">
					<div className="space-y-1">
						<h2 className="font-semibold text-base text-fg-strong">
							{train.trends}
						</h2>
						<p className="text-fg-muted text-sm">{train.trendsLead}</p>
					</div>
					{trends.map((t) => {
						const own = tally(
							QUESTION_INDEX.filter(
								(q) => q.genre === genreId && q.topic === t.topic,
							),
							progress,
						);
						return (
							<ShareBar
								key={t.topic}
								label={genre[t.topic]}
								max={SHARE_AXIS_MAX}
								note={
									own.seen === 0
										? common.notStarted
										: fill(train.own, { rate: percent(accuracy(own)) })
								}
								value={t.share}
								valueText={percent(t.share)}
							/>
						);
					})}
				</section>
			)}
		</div>
	);
}
