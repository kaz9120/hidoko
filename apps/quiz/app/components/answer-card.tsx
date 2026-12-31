import { CheckIcon, XIcon } from "lucide-react";
import type { Ref } from "react";
import { useCopy } from "~/lib/locale";
import type { Question } from "~/lib/questions";
import { QuestionFigure } from "./question-figure";

/** 長い答えも、2 行ほどに収める */
const sizeOf = (answer: string) =>
	answer.length <= 7
		? "text-4xl"
		: answer.length <= 14
			? "text-3xl"
			: "text-2xl";

/** 答えたあとの面。正解の言葉をいちばん大きく見せ、正解なら火の色で光らせる */
export function AnswerCard({
	question,
	chosen,
	answerRef,
}: {
	question: Question;
	/** 選んだ選択肢。「わからない」は null */
	chosen: string | null;
	answerRef?: Ref<HTMLDivElement>;
}) {
	const { genres, quiz } = useCopy();
	const isCorrect = chosen === question.answer;
	return (
		<div className="flex flex-col gap-6">
			<div className="flex flex-col gap-2">
				<p className="text-fg-muted text-sm">{genres[question.genre].name}</p>
				<h2 className="text-base text-fg-muted" lang="ja">
					{question.question}
				</h2>
			</div>
			{question.image && (
				<QuestionFigure
					image={question.image}
					questionId={question.id}
					showCredit
				/>
			)}
			<div className="flex flex-col gap-4">
				<div
					// 上のバーと下のボタンに隠れない位置まで送れるようにする
					className="motion-settle flex scroll-mt-16 scroll-mb-36 flex-col gap-1.5 starting:translate-y-3 starting:opacity-0"
					ref={answerRef}
				>
					{isCorrect ? (
						<p className="flex items-center gap-1.5 font-semibold text-brand text-sm">
							<CheckIcon aria-hidden="true" className="size-4" />
							{quiz.correct}
						</p>
					) : (
						chosen !== null && (
							<p className="flex items-center gap-1.5 text-danger text-sm">
								<XIcon
									aria-label={quiz.yourAnswer}
									className="size-4 shrink-0"
									role="img"
								/>
								<span lang="ja">{chosen}</span>
							</p>
						)
					)}
					<p
						className={`font-semibold text-balance tracking-tight [word-break:auto-phrase] ${sizeOf(question.answer)} ${isCorrect ? "text-brand" : "text-fg-strong"}`}
						lang="ja"
					>
						{question.answer}
					</p>
				</div>
				<p className="text-base text-fg" lang="ja">
					{question.explanation}
				</p>
			</div>
		</div>
	);
}
