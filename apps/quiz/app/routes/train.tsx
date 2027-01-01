import { fill } from "app-kit/copy";
import { useState } from "react";
import { useSearchParams } from "react-router";
import { Button, ToggleGroup, ToggleGroupItem } from "takibi-design-system";
import { GENRE_IDS, isGenreId, isTopicId, topicIdsOf } from "~/lib/genres";
import { useCopy } from "~/lib/locale";
import { useStartQuiz } from "~/lib/quiz-actions";
import { pageMeta } from "~/lib/site";
import { useHydrated } from "~/lib/store";

export const meta = pageMeta((copy) => copy.train);

const CHOICE =
	"min-h-[clamp(2.75rem,6.5dvh,3.5rem)] rounded-lg border border-line bg-surface-raised px-2 py-1 text-sm leading-tight text-fg hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-focus aria-pressed:border-brand aria-pressed:bg-brand-soft aria-pressed:font-semibold aria-pressed:text-brand";

const COUNTS = [10, 20, 50];

export default function Train() {
	const { genres, shell, train } = useCopy();
	const { start, pending } = useStartQuiz();
	const [params, setParams] = useSearchParams();
	// prerender の HTML には検索部がないので、hydration のあとに読む
	const hydrated = useHydrated();
	const genreParam = hydrated ? params.get("genre") : null;
	const topicParam = hydrated ? params.get("topic") : null;
	const genreId = isGenreId(genreParam) ? genreParam : GENRE_IDS[0];
	const topic = isTopicId(topicParam) ? topicParam : undefined;
	const [count, setCount] = useState(COUNTS[0]);

	const genre = genres[genreId];

	const select = (next: Record<string, string>) =>
		setParams(next, { replace: true, preventScrollReset: true });

	return (
		<div className="flex flex-1 flex-col gap-[clamp(0.75rem,3dvh,1.5rem)] sm:gap-8">
			<h1 className="sr-only">{shell.practice}</h1>

			<section aria-label={train.subject}>
				<div className="grid grid-cols-3 gap-1.5 sm:grid-cols-5 sm:gap-2">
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

			<section aria-label={train.topic}>
				<div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 sm:gap-2">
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

			{/* 始めるボタンは、親指の届く下の端に置く。広い画面では、選んだもののすぐ下に置く */}
			<div className="mt-auto flex items-center gap-3 pb-2 sm:mt-0">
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
					onClick={() => start({ mode: "train", genre: genreId, topic, count })}
					size="lg"
				>
					{train.start}
				</Button>
			</div>
		</div>
	);
}
