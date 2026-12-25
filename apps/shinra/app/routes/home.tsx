import {
	ClipboardListIcon,
	FlameIcon,
	NewspaperIcon,
	RotateCcwIcon,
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
import { percent } from "~/components/share-bar";
import { GENRES } from "~/lib/genres";
import { accuracy, isDue, tally } from "~/lib/progress";
import { QUESTIONS } from "~/lib/questions";
import type { QuizRequest } from "~/lib/quiz";
import { MODE_LABELS, startQuiz } from "~/lib/quiz-actions";
import { pageMeta } from "~/lib/site";
import { progressStore, sessionStore, useNow } from "~/lib/store";

export const meta = () => pageMeta();

const MOCK_COUNTS = [50, 100, 500];

export default function Home() {
	const navigate = useNavigate();
	const progress = progressStore.use();
	const session = sessionStore.use();
	const now = useNow();
	const dueCount = QUESTIONS.filter((q) =>
		isDue(progress.records[q.id], now),
	).length;
	const total = tally(QUESTIONS, progress);
	const resumable = session && !session.finishedAt ? session : undefined;

	const start = (request: QuizRequest) => {
		if (startQuiz(request)) navigate("/quiz");
	};

	return (
		<div className="flex flex-col gap-8">
			<section className="flex flex-col gap-4">
				<div className="space-y-1">
					<h1 className="text-balance font-semibold text-2xl text-fg-strong">
						4択で学ぶ、10ジャンルの知識
					</h1>
					<p className="text-fg-muted text-sm">
						知識検定と同じ順にジャンルが巡ります。答えのあとに解説とWikipediaの記事を読めます。
					</p>
				</div>
				{resumable ? (
					<div className="flex flex-col gap-2.5">
						<Button onClick={() => navigate("/quiz")} size="lg">
							{MODE_LABELS[resumable.mode]}の続きを解く（
							{resumable.index + 1}/{resumable.items.length}）
						</Button>
						<Button
							onClick={() => start({ mode: "quick", count: 10 })}
							size="lg"
							variant="secondary"
						>
							新しく10問を解く
						</Button>
					</div>
				) : (
					<Button onClick={() => start({ mode: "quick", count: 10 })} size="lg">
						<FlameIcon />
						10問を解く
					</Button>
				)}
			</section>

			<section aria-label="ほかの解き方" className="grid gap-3 sm:grid-cols-2">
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
						通しで解き、最後に採点します。途中で閉じても続きから解けます。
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
								{count === 500 ? "本番と同じ数" : "10ジャンル"}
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
							QUESTIONS.filter((q) => q.genre === genre.id),
							progress,
						);
						const Icon = genre.icon;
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
