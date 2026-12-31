import { BookmarkIcon, CheckIcon, XIcon } from "lucide-react";
import { Badge, Button } from "takibi-design-system";
import { useCopy } from "~/lib/locale";
import type { Question } from "~/lib/questions";
import { QuestionFigure } from "./question-figure";

const NUMERALS = ["①", "②", "③", "④"];

export function QuestionCard({
	question,
	options,
	chosen,
	revealed,
	onChoose,
	bookmarked,
	onToggleBookmark,
}: {
	question: Question;
	options: string[];
	/** 選んだ選択肢。まだなら undefined、「わからない」は null */
	chosen: string | null | undefined;
	/** 正誤を見せるか */
	revealed: boolean;
	onChoose: (option: string) => void;
	bookmarked: boolean;
	onToggleBookmark: () => void;
}) {
	const { genres, quiz } = useCopy();
	const genre = genres[question.genre];
	return (
		<div className="flex flex-col gap-5">
			<div className="flex items-start gap-2">
				<div className="flex min-h-9 flex-1 flex-wrap items-center gap-2 text-fg-muted text-sm">
					<Badge>{genre.name}</Badge>
					<span>{genre[question.topic]}</span>
				</div>
				<Button
					aria-label={quiz.save}
					aria-pressed={bookmarked}
					onClick={onToggleBookmark}
					size="icon"
					variant="ghost"
				>
					<BookmarkIcon
						className={bookmarked ? "fill-current text-brand" : undefined}
					/>
				</Button>
			</div>
			<h2
				className="text-balance font-semibold text-fg-strong text-lg"
				lang="ja"
			>
				{question.question}
			</h2>
			{question.image && (
				<QuestionFigure
					image={question.image}
					questionId={question.id}
					showCredit={revealed}
				/>
			)}
			<ul className="flex flex-col gap-2.5">
				{options.map((option, i) => {
					const isAnswer = option === question.answer;
					const isChosen = option === chosen;
					const state = !revealed
						? isChosen
							? "chosen"
							: "idle"
						: isAnswer
							? "correct"
							: isChosen
								? "wrong"
								: "rest";
					return (
						<li key={option}>
							<button
								aria-pressed={isChosen}
								className="flex min-h-14 w-full items-center gap-3 rounded-lg border border-line bg-surface-raised px-4 py-3 text-left text-base text-fg transition-colors duration-(--duration-fast) ease-standard data-[state=idle]:hover:border-line-strong data-[state=idle]:hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-focus focus-visible:outline-offset-2 data-[state=chosen]:border-brand data-[state=chosen]:bg-brand-soft data-[state=correct]:border-success data-[state=correct]:bg-success-soft data-[state=wrong]:border-danger data-[state=wrong]:bg-danger-soft data-[state=rest]:text-fg-muted"
								data-state={state}
								disabled={revealed}
								onClick={() => onChoose(option)}
								type="button"
							>
								<span aria-hidden="true" className="shrink-0 text-fg-muted">
									{NUMERALS[i]}
								</span>
								<span className="min-w-0 flex-1" lang="ja">
									{option}
								</span>
								{state === "correct" && (
									<span className="flex shrink-0 items-center gap-1 text-sm text-success">
										<CheckIcon aria-hidden="true" className="size-4" />
										{quiz.correctOption}
									</span>
								)}
								{state === "wrong" && (
									<span className="flex shrink-0 items-center gap-1 text-danger text-sm">
										<XIcon aria-hidden="true" className="size-4" />
										{quiz.yourAnswer}
									</span>
								)}
							</button>
						</li>
					);
				})}
			</ul>
		</div>
	);
}
