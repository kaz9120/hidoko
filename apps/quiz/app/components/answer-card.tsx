import type { Ref } from "react";
import { useCopy } from "~/lib/locale";
import type { Question } from "~/lib/questions";
import { QuestionFigure } from "./question-figure";
import { Verdict } from "./verdict";

/** 長い答えも、2 行ほどに収める */
const sizeOf = (answer: string) =>
	answer.length <= 7
		? "text-4xl"
		: answer.length <= 14
			? "text-3xl"
			: "text-2xl";

/** 答えたあとの面。合っていたかを先に知らせ、正解の言葉をいちばん大きく見せる */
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
	const { genres } = useCopy();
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
					className="motion-settle flex scroll-mt-16 scroll-mb-36 flex-col gap-4 starting:translate-y-3 starting:opacity-0"
					ref={answerRef}
				>
					{chosen !== null && (
						<Verdict chosen={chosen} isCorrect={chosen === question.answer} />
					)}
					<p
						className={`font-semibold text-balance text-fg-strong tracking-tight [word-break:auto-phrase] ${sizeOf(question.answer)}`}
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
