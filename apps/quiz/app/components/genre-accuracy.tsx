import { ChevronDownIcon } from "lucide-react";
import { Link } from "react-router";
import { GENRE_IDS, topicIdsOf } from "~/lib/genres";
import { useCopy, useLocalePath } from "~/lib/locale";
import { accuracy, type Progress, tally } from "~/lib/progress";
import { QUESTION_INDEX } from "~/lib/question-index";
import { percent } from "./share-bar";

/** 正答率ごとの濃さ。区切りは通知表の評価に合わせる */
function tint(rate: number | undefined) {
	if (rate === undefined) return "bg-surface-sunken";
	if (rate < 0.4) return "bg-chart-1/20";
	if (rate < 0.55) return "bg-chart-1/40";
	return rate < 0.7 ? "bg-chart-1/65" : "bg-chart-1";
}

/** ジャンルごとの正答率。マスは分野で、開くと名前と数字が出る */
export function GenreAccuracy({ progress }: { progress: Progress }) {
	const { genres } = useCopy();
	const path = useLocalePath();
	return (
		<ul className="divide-y divide-line-subtle rounded-lg border border-line-subtle bg-surface-raised text-sm">
			{GENRE_IDS.map((genre) => {
				const questions = QUESTION_INDEX.filter((q) => q.genre === genre);
				const topics = topicIdsOf(genre).map((topic) => ({
					topic,
					rate: accuracy(
						tally(
							questions.filter((q) => q.topic === topic),
							progress,
						),
					),
				}));
				return (
					<li key={genre}>
						<details className="group">
							<summary className="flex min-h-12 cursor-pointer list-none items-center gap-3 px-4 hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-focus [&::-webkit-details-marker]:hidden">
								<span className="min-w-0 flex-1 text-fg-strong">
									{genres[genre].name}
								</span>
								<span
									aria-hidden="true"
									className="flex w-27 shrink-0 gap-0.5 sm:w-32"
								>
									{topics.map(({ topic, rate }) => (
										<span
											className={`size-4 rounded-sm sm:size-5 ${tint(rate)}`}
											key={topic}
										/>
									))}
								</span>
								<span className="w-10 shrink-0 text-right text-fg-strong tabular-nums">
									{percent(accuracy(tally(questions, progress)))}
								</span>
								<ChevronDownIcon
									aria-hidden="true"
									className="size-4 shrink-0 text-fg-muted group-open:rotate-180"
								/>
							</summary>
							<ul className="pb-2">
								{topics.map(({ topic, rate }) => (
									<li key={topic}>
										<Link
											className="flex min-h-11 items-center gap-3 pr-11 pl-8 hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-focus"
											to={path(`/train?genre=${genre}&topic=${topic}`)}
										>
											<span
												aria-hidden="true"
												className={`size-3 rounded-sm ${tint(rate)}`}
											/>
											<span className="min-w-0 flex-1 text-fg">
												{genres[genre][topic]}
											</span>
											<span className="text-fg-muted tabular-nums">
												{percent(rate)}
											</span>
										</Link>
									</li>
								))}
							</ul>
						</details>
					</li>
				);
			})}
		</ul>
	);
}
