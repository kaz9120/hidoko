import { fill } from "app-kit/copy";
import { RotateCcwIcon, TargetIcon } from "lucide-react";
import type { ReactNode } from "react";
import { useNavigate } from "react-router";
import {
	Button,
	InteractiveCard,
	InteractiveCardDescription,
	InteractiveCardTitle,
} from "takibi-design-system";
import { StreakWeek } from "~/components/streak-week";
import { dayKey, EXAM, SECONDS_PER_QUESTION } from "~/lib/exam";
import { useCopy, useLocalePath } from "~/lib/locale";
import { isDue } from "~/lib/progress";
import { QUESTION_INDEX } from "~/lib/question-index";
import { REVIEW_COUNT } from "~/lib/quiz";
import { useStartQuiz } from "~/lib/quiz-actions";
import { pageMeta } from "~/lib/site";
import { progressStore, sessionStore, useHydrated, useNow } from "~/lib/store";

export const meta = pageMeta();

const QUICK_COUNT = 10;
const WEAK_COUNT = 10;
const MOCK_COUNTS = [50, 100, EXAM.questions];

export default function Home() {
	const copy = useCopy();
	const { home, modes, common } = copy;
	const navigate = useNavigate();
	const path = useLocalePath();
	const { start, pending } = useStartQuiz();
	const session = sessionStore.use();
	const progress = progressStore.use();
	const now = useNow();
	// 作った日の日付が HTML に残っているので、画面の準備ができるまで今日を決めない
	const hydrated = useHydrated();
	const due = QUESTION_INDEX.filter((q) =>
		isDue(progress.records[q.id], now),
	).length;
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
				<div className="flex flex-col gap-5 rounded-lg border border-line-subtle bg-surface-raised p-5 shadow-card">
					<StreakWeek
						days={progress.days}
						today={hydrated ? dayKey(now) : undefined}
					/>
					<Button
						disabled={pending}
						onClick={() => start({ mode: "quick", count: QUICK_COUNT })}
						size="lg"
					>
						{fill(home.start, { count: QUICK_COUNT })}
					</Button>
				</div>
				{copy.site.questionLanguage && (
					<p className="text-fg-muted text-sm">{copy.site.questionLanguage}</p>
				)}
			</div>

			<section aria-label={home.moreWays} className="grid grid-cols-2 gap-3">
				<ModeCard
					description={questions(Math.min(due, REVIEW_COUNT))}
					icon={<RotateCcwIcon className="size-5" />}
					onClick={() => start({ mode: "review", count: REVIEW_COUNT })}
					title={modes.review}
				/>
				<ModeCard
					description={questions(WEAK_COUNT)}
					icon={<TargetIcon className="size-5" />}
					onClick={() => start({ mode: "weak", count: WEAK_COUNT })}
					title={modes.weak}
				/>
			</section>

			<section className="flex flex-col gap-3">
				<h2 className="font-semibold text-fg-strong text-lg">{modes.mock}</h2>
				<div className="grid grid-cols-3 gap-3">
					{MOCK_COUNTS.map((count) => (
						<InteractiveCard
							className="items-center gap-1 p-4 text-center"
							key={count}
							onClick={() => start({ mode: "mock", count })}
						>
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
		<InteractiveCard className="gap-1 p-4" onClick={onClick}>
			<span aria-hidden="true" className="text-fg-muted">
				{icon}
			</span>
			<InteractiveCardTitle>{title}</InteractiveCardTitle>
			<InteractiveCardDescription>{description}</InteractiveCardDescription>
		</InteractiveCard>
	);
}
