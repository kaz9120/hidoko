import { useCopy } from "~/lib/locale";
import type { Question } from "~/lib/questions";
import { QuestionFigure } from "./question-figure";
import { TypedText } from "./typed-text";

/** 設問と 4 つの選択肢。答えたあとは AnswerCard に替わる */
export function QuestionCard({
	question,
	options,
	chosen,
	onChoose,
	stop,
	onType,
}: {
	question: Question;
	options: string[];
	/** 選んだ選択肢。まだなら undefined、「わからない」は null */
	chosen: string | null | undefined;
	onChoose: (option: string) => void;
	/** 早押しで、問題文の何文字目で押したか。null の間は、問題文だけを出す */
	stop?: number | null;
	onType?: (count: number) => void;
}) {
	const { genres } = useCopy();
	return (
		<div className="flex flex-col gap-6">
			<div className="flex flex-col gap-2">
				<p className="text-fg-muted text-sm">{genres[question.genre].name}</p>
				<h2
					className="font-semibold text-fg-strong text-xl leading-relaxed [word-break:auto-phrase]"
					lang="ja"
				>
					{stop !== undefined && onType ? (
						<TypedText onType={onType} stop={stop} text={question.question} />
					) : (
						question.question
					)}
				</h2>
			</div>
			{question.image && (
				<QuestionFigure
					image={question.image}
					questionId={question.id}
					showCredit={false}
				/>
			)}
			{stop !== null && (
				<ul className="flex flex-col gap-2.5">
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
			)}
		</div>
	);
}
