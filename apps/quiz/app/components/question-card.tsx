import type { Question } from "~/lib/questions";
import type { QuizItem } from "~/lib/quiz";
import { QuestionFigure } from "./question-figure";
import { Reason } from "./reason";

/** 設問と 4 つの選択肢。答えたあとは AnswerCard に替わる */
export function QuestionCard({
	question,
	options,
	chosen,
	onChoose,
	last,
	isRecalling = false,
}: {
	question: Question;
	options: string[];
	/** 選んだ選択肢。まだなら undefined、「わからない」は null */
	chosen: string | null | undefined;
	onChoose: (option: string) => void;
	last?: QuizItem["last"];
	/** 選択肢を見る前に、思い出す間。場所だけを空けておき、出たときに問題文が動かないようにする */
	isRecalling?: boolean;
}) {
	return (
		<div className="flex flex-col gap-6">
			<div className="flex flex-col gap-2">
				<Reason last={last} question={question} />
				<h2
					className="font-semibold text-fg-strong text-xl leading-relaxed [word-break:auto-phrase]"
					lang="ja"
				>
					{question.question}
				</h2>
			</div>
			{question.image && (
				<QuestionFigure
					image={question.image}
					questionId={question.id}
					showCredit={false}
				/>
			)}
			<ul
				className={`flex flex-col gap-2.5 ${isRecalling ? "invisible translate-y-3 opacity-0" : last ? "transition-[opacity,translate] duration-300" : ""}`}
			>
				{options.map((option, i) => (
					<li key={option}>
						<button
							aria-pressed={option === chosen}
							className="motion-press-surface flex min-h-15 w-full items-center gap-4 rounded-lg border border-line bg-surface-raised px-4 py-3 text-left text-base text-fg-strong hover:border-line-strong hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-focus focus-visible:outline-offset-2 aria-pressed:border-brand aria-pressed:bg-brand-soft"
							onClick={() => onChoose(option)}
							type="button"
						>
							<span
								aria-hidden="true"
								className="shrink-0 text-fg-muted text-sm tabular-nums"
							>
								{i + 1}
							</span>
							<span className="min-w-0 flex-1" lang="ja">
								{option}
							</span>
						</button>
					</li>
				))}
			</ul>
		</div>
	);
}
