import { fill } from "app-kit/copy";
import { ShuffleIcon, TargetIcon } from "lucide-react";
import type { ReactNode } from "react";
import { useNavigate } from "react-router";
import {
	Button,
	InteractiveCard,
	InteractiveCardDescription,
	InteractiveCardTitle,
} from "takibi-design-system";
import { PlanCard } from "~/components/plan-card";
import { EXAM, SECONDS_PER_QUESTION } from "~/lib/exam";
import { useCopy, useLocalePath } from "~/lib/locale";
import { useStartQuiz } from "~/lib/quiz-actions";
import { pageMeta } from "~/lib/site";
import { sessionStore } from "~/lib/store";

export const meta = pageMeta();

const MOCK_COUNTS = [50, 100, EXAM.questions];

export default function Home() {
	const copy = useCopy();
	const { home, modes, common } = copy;
	const navigate = useNavigate();
	const path = useLocalePath();
	const { start, pending } = useStartQuiz();
	const session = sessionStore.use();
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

			<section aria-label={home.moreWays} className="grid grid-cols-2 gap-3">
				<ModeCard
					description={questions(10)}
					icon={<ShuffleIcon className="size-5" />}
					onClick={() => start({ mode: "quick", count: 10 })}
					title={modes.quick}
				/>
				<ModeCard
					description={questions(10)}
					icon={<TargetIcon className="size-5" />}
					onClick={() => start({ mode: "weak", count: 10 })}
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
