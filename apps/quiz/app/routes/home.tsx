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
import { GENRES } from "~/lib/genres";
import { accuracy, isDue, MODE_LABELS, tally } from "~/lib/progress";
import { QUESTION_INDEX } from "~/lib/question-index";
import { useStartQuiz } from "~/lib/quiz-actions";
import { pageMeta, SITE_NAME } from "~/lib/site";
import { progressStore, sessionStore, useNow } from "~/lib/store";

export const meta = () => pageMeta();

const MOCK_COUNTS = [50, 100, EXAM.questions];

export default function Home() {
	const navigate = useNavigate();
	const { start, pending } = useStartQuiz();
	const progress = progressStore.use();
	const session = sessionStore.use();
	const now = useNow();
	const dueCount = QUESTION_INDEX.filter((q) =>
		isDue(progress.records[q.id], now),
	).length;
	const total = tally(QUESTION_INDEX, progress);
	const resumable = session && !session.finishedAt ? session : undefined;

	return (
		<div className="flex flex-col gap-8">
			<div className="flex flex-col gap-4">
				<h1 className="sr-only">{SITE_NAME}</h1>
				{resumable && (
					<Button
						onClick={() => navigate("/quiz")}
						size="lg"
						variant="secondary"
					>
						{MODE_LABELS[resumable.mode]}の続きを解く（{resumable.index + 1}/
						{resumable.items.length}）
					</Button>
				)}
				<PlanCard onStart={start} pending={pending} />
			</div>

			<section aria-label="ほかの解き方" className="grid gap-3 sm:grid-cols-2">
				<ModeCard
					description="10ジャンルから1問ずつ出します"
					icon={<ShuffleIcon className="size-5" />}
					onClick={() => start({ mode: "quick", count: 10 })}
					title="おまかせ 10問"
				/>
				<ModeCard
					description="今年の出来事だけを出します"
					icon={<NewspaperIcon className="size-5" />}
					onClick={() =>
						start({ mode: "train", genre: "news-2026", count: 10 })
					}
					title="時事2026 10問"
				/>
				<ModeCard
					description="正答率の低い分野を多めに出します"
					icon={<TargetIcon className="size-5" />}
					onClick={() => start({ mode: "weak", count: 10 })}
					title="苦手克服 10問"
				/>
				<ModeCard
					description={
						dueCount > 0
							? `${dueCount}問が復習の時期です`
							: "いま復習する問題はありません"
					}
					icon={<RotateCcwIcon className="size-5" />}
					onClick={() => navigate("/review")}
					title="復習"
				/>
			</section>

			<section className="flex flex-col gap-3">
				<div className="space-y-1">
					<h2 className="font-semibold text-fg-strong text-lg">模試</h2>
					<p className="text-fg-muted text-sm">
						本番と同じ1問{Math.round(SECONDS_PER_QUESTION)}
						秒の速さで時間を計り、最後に採点します。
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
							<InteractiveCardTitle>{count}問</InteractiveCardTitle>
							<InteractiveCardDescription>
								{Math.round((count * SECONDS_PER_QUESTION) / 60)}分
							</InteractiveCardDescription>
						</InteractiveCard>
					))}
				</div>
			</section>

			<section className="flex flex-col gap-3">
				<div className="flex items-baseline justify-between gap-3">
					<h2 className="font-semibold text-fg-strong text-lg">ジャンル</h2>
					<p className="text-fg-muted text-sm tabular-nums">
						{total.covered}/{total.total}問を学習
					</p>
				</div>
				<div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
					{GENRES.map((genre) => {
						const t = tally(
							QUESTION_INDEX.filter((q) => q.genre === genre.id),
							progress,
						);
						const Icon = GENRE_ICONS[genre.id];
						return (
							<InteractiveCard
								className="p-4"
								key={genre.id}
								onClick={() => navigate(`/train?genre=${genre.id}`)}
							>
								<Icon aria-hidden="true" className="size-5 text-fg-muted" />
								<InteractiveCardTitle>{genre.name}</InteractiveCardTitle>
								<InteractiveCardDescription>
									{t.seen === 0 ? "未学習" : `正答率 ${percent(accuracy(t))}`}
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
