import { fill } from "app-kit/copy";
import {
	ClipboardListIcon,
	NewspaperIcon,
	RotateCcwIcon,
	ShuffleIcon,
	TargetIcon,
} from "lucide-react";
import type { ReactNode } from "react";
import { useNavigate } from "react-router";
import {
	Button,
	InteractiveCard,
	InteractiveCardArrow,
	InteractiveCardDescription,
	InteractiveCardTitle,
} from "takibi-design-system";
import { PlanCard } from "~/components/plan-card";
import { percent } from "~/components/share-bar";
import { EXAM, SECONDS_PER_QUESTION } from "~/lib/exam";
import { GENRE_ICONS } from "~/lib/genre-icons";
import { GENRE_IDS } from "~/lib/genres";
import { useCopy, useLocalePath } from "~/lib/locale";
import { accuracy, isDue, tally } from "~/lib/progress";
import { QUESTION_INDEX } from "~/lib/question-index";
import { useStartQuiz } from "~/lib/quiz-actions";
import { pageMeta } from "~/lib/site";
import { progressStore, sessionStore, useNow } from "~/lib/store";

export const meta = pageMeta();

const MOCK_COUNTS = [50, 100, EXAM.questions];

export default function Home() {
	const copy = useCopy();
	const { home, modes, common } = copy;
	const navigate = useNavigate();
	const path = useLocalePath();
	const { start, pending } = useStartQuiz();
	const progress = progressStore.use();
	const session = sessionStore.use();
	const now = useNow();
	const dueCount = QUESTION_INDEX.filter((q) =>
		isDue(progress.records[q.id], now),
	).length;
	const total = tally(QUESTION_INDEX, progress);
	const questions = (count: number) => fill(common.questions, { count });
	const resumable = session && !session.finishedAt ? session : undefined;

	return (
		<div className="flex flex-col gap-8">
			<div className="flex flex-col gap-4">
				<h1 className="sr-only">{copy.site.name}</h1>
				{resumable && (
					<Button
						onClick={() => navigate(path("/quiz"))}
						size="lg"
						variant="secondary"
					>
						{fill(home.resume, {
							mode: modes[resumable.mode],
							done: resumable.index + 1,
							total: resumable.items.length,
						})}
					</Button>
				)}
				<PlanCard onStart={start} pending={pending} />
				{copy.site.questionLanguage && (
					<p className="text-fg-muted text-sm">{copy.site.questionLanguage}</p>
				)}
			</div>

			<section aria-label={home.moreWays} className="grid gap-3 sm:grid-cols-2">
				<ModeCard
					description={questions(10)}
					icon={<ShuffleIcon className="size-5" />}
					onClick={() => start({ mode: "quick", count: 10 })}
					title={modes.quick}
				/>
				<ModeCard
					description={questions(10)}
					icon={<NewspaperIcon className="size-5" />}
					onClick={() =>
						start({ mode: "train", genre: "news-2026", count: 10 })
					}
					title={home.news}
				/>
				<ModeCard
					description={questions(10)}
					icon={<TargetIcon className="size-5" />}
					onClick={() => start({ mode: "weak", count: 10 })}
					title={modes.weak}
				/>
				<ModeCard
					description={
						dueCount > 0
							? fill(home.reviewDue, { count: dueCount })
							: home.reviewNone
					}
					icon={<RotateCcwIcon className="size-5" />}
					onClick={() => navigate(path("/review"))}
					title={modes.review}
				/>
			</section>

			<section className="flex flex-col gap-3">
				<div className="space-y-1">
					<h2 className="font-semibold text-fg-strong text-lg">{modes.mock}</h2>
					<p className="text-fg-muted text-sm">
						{fill(home.mockLead, {
							seconds: Math.round(SECONDS_PER_QUESTION),
						})}
					</p>
				</div>
				<div className="grid grid-cols-3 gap-3">
					{MOCK_COUNTS.map((count) => (
						<InteractiveCard
							className="items-center gap-1 p-4 text-center"
							key={count}
							onClick={() => start({ mode: "mock", count })}
						>
							<ClipboardListIcon
								aria-hidden="true"
								className="size-5 text-fg-muted"
							/>
							<InteractiveCardTitle>{questions(count)}</InteractiveCardTitle>
							<InteractiveCardDescription>
								{fill(home.minutes, {
									minutes: Math.round((count * SECONDS_PER_QUESTION) / 60),
								})}
							</InteractiveCardDescription>
						</InteractiveCard>
					))}
				</div>
			</section>

			<section className="flex flex-col gap-3">
				<div className="flex items-baseline justify-between gap-3">
					<h2 className="font-semibold text-fg-strong text-lg">
						{home.subjects}
					</h2>
					<p className="text-fg-muted text-sm tabular-nums">
						{fill(home.studied, {
							done: total.covered,
							total: total.total,
						})}
					</p>
				</div>
				<div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
					{GENRE_IDS.map((genre) => {
						const t = tally(
							QUESTION_INDEX.filter((q) => q.genre === genre),
							progress,
						);
						const Icon = GENRE_ICONS[genre];
						return (
							<InteractiveCard
								className="p-4"
								key={genre}
								onClick={() => navigate(path(`/train?genre=${genre}`))}
							>
								<Icon aria-hidden="true" className="size-5 text-fg-muted" />
								<InteractiveCardTitle>
									{copy.genres[genre].name}
								</InteractiveCardTitle>
								<InteractiveCardDescription>
									{t.seen === 0
										? common.notStarted
										: fill(home.accuracy, { rate: percent(accuracy(t)) })}
								</InteractiveCardDescription>
							</InteractiveCard>
						);
					})}
				</div>
			</section>
		</div>
	);
}

function ModeCard({
	icon,
	title,
	description,
	onClick,
}: {
	icon: ReactNode;
	title: string;
	description: string;
	onClick: () => void;
}) {
	return (
		<InteractiveCard
			className="flex-row items-center gap-4 p-4"
			onClick={onClick}
		>
			<span aria-hidden="true" className="text-fg-muted">
				{icon}
			</span>
			<span className="min-w-0 flex-1">
				<InteractiveCardTitle>{title}</InteractiveCardTitle>
				<InteractiveCardDescription>{description}</InteractiveCardDescription>
			</span>
			<InteractiveCardArrow />
		</InteractiveCard>
	);
}
