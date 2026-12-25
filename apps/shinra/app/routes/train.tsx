import { useState } from "react";
import { useSearchParams } from "react-router";
import { Button, ToggleGroup, ToggleGroupItem } from "takibi-design-system";
import { percent, ShareBar } from "~/components/share-bar";
import {
	GENRES,
	genreById,
	isExamGenreId,
	isGenreId,
	isTopicId,
	topicIdsOf,
} from "~/lib/genres";
import { accuracy, tally } from "~/lib/progress";
import { QUESTION_INDEX } from "~/lib/question-index";
import { useStartQuiz } from "~/lib/quiz-actions";
import { pageMeta } from "~/lib/site";
import { progressStore, useHydrated } from "~/lib/store";
import { SHARE_AXIS_MAX, topicTrends } from "~/lib/trends";

export const meta = () =>
	pageMeta(
		"ジャンル別の練習",
		"知識検定の10ジャンルと2026年の時事を、分野ごとに練習します。",
	);

const CHOICE =
	"min-h-11 rounded-lg border border-line bg-surface-raised px-3 py-2 text-sm text-fg transition-colors duration-(--duration-fast) ease-standard hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-focus aria-pressed:border-brand aria-pressed:bg-brand-soft aria-pressed:font-semibold aria-pressed:text-brand";

const COUNTS = [10, 20, 50];

export default function Train() {
	const { start, pending } = useStartQuiz();
	const progress = progressStore.use();
	const [params, setParams] = useSearchParams();
	// prerender の HTML には検索部がないので、hydration のあとに読む
	const hydrated = useHydrated();
	const genreParam = hydrated ? params.get("genre") : null;
	const topicParam = hydrated ? params.get("topic") : null;
	const genreId = isGenreId(genreParam) ? genreParam : GENRES[0].id;
	const topic = isTopicId(topicParam) ? topicParam : undefined;
	const [count, setCount] = useState(COUNTS[0]);

	const genre = genreById(genreId);
	const trends = isExamGenreId(genreId) ? topicTrends(genreId) : undefined;
	const pool = QUESTION_INDEX.filter(
		(q) => q.genre === genreId && (!topic || q.topic === topic),
	);

	const select = (next: Record<string, string>) =>
		setParams(next, { replace: true, preventScrollReset: true });

	return (
		<div className="flex flex-col gap-8">
			<h1 className="font-semibold text-2xl text-fg-strong">
				ジャンル別の練習
			</h1>

			<section className="flex flex-col gap-3">
				<h2 className="font-semibold text-base text-fg-strong">ジャンル</h2>
				<div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
					{GENRES.map((g) => (
						<button
							aria-pressed={g.id === genreId}
							className={CHOICE}
							key={g.id}
							onClick={() => select({ genre: g.id })}
							type="button"
						>
							{g.name}
						</button>
					))}
				</div>
			</section>

			<section className="flex flex-col gap-3">
				<h2 className="font-semibold text-base text-fg-strong">分野</h2>
				<div className="flex flex-wrap gap-2">
					<button
						aria-pressed={!topic}
						className={CHOICE}
						onClick={() => select({ genre: genreId })}
						type="button"
					>
						すべて
					</button>
					{topicIdsOf(genreId).map((id) => (
						<button
							aria-pressed={id === topic}
							className={CHOICE}
							key={id}
							onClick={() => select({ genre: genreId, topic: id })}
							type="button"
						>
							{genre.topics[id]}
						</button>
					))}
				</div>
			</section>

			<section className="flex flex-col gap-3">
				<h2 className="font-semibold text-base text-fg-strong">問題数</h2>
				<ToggleGroup
					aria-label="問題数"
					onValueChange={(v) => {
						if (v[0]) setCount(Number(v[0]));
					}}
					size="lg"
					value={[String(count)]}
					variant="segmented"
				>
					{COUNTS.map((n) => (
						<ToggleGroupItem key={n} value={String(n)}>
							{n}問
						</ToggleGroupItem>
					))}
				</ToggleGroup>
				{pool.length < count && (
					<p className="text-fg-muted text-sm">
						この分野の問題は{pool.length}問です。
					</p>
				)}
			</section>

			<Button
				disabled={pending}
				onClick={() => start({ mode: "train", genre: genreId, topic, count })}
				size="lg"
			>
				{topic ? genre.topics[topic] : genre.name}を
				{Math.min(count, pool.length)}問解く
			</Button>

			{trends && (
				<section className="flex flex-col gap-4">
					<div className="space-y-1">
						<h2 className="font-semibold text-base text-fg-strong">
							{genre.name}の出題の割合
						</h2>
						<p className="text-fg-muted text-sm">
							過去3回の設問を分野に分けた割合です。
						</p>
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
								label={genre.topics[t.topic]}
								max={SHARE_AXIS_MAX}
								note={
									own.seen === 0
										? "未学習"
										: `自分の正答率 ${percent(accuracy(own))}`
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
