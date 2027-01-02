import { CheckIcon, XIcon } from "lucide-react";
import type { ReactNode, Ref } from "react";
import { contrast } from "~/lib/contrast";
import { useCopy } from "~/lib/locale";
import type { Question } from "~/lib/questions";
import type { QuizItem } from "~/lib/quiz";
import { QuestionFigure } from "./question-figure";
import { Reason } from "./reason";
import { Verdict } from "./verdict";

/** 長い答えも、2 行ほどに収める。間違えたときは、印の分だけ幅が狭い */
const sizeOf = (answer: string, isNarrow: boolean) =>
	answer.length <= (isNarrow ? 6 : 7)
		? "text-4xl"
		: answer.length <= 14
			? "text-3xl"
			: "text-2xl";

/**
 * 答えたあとの面。正解の言葉をいちばん大きく見せる。
 * 間違えたときは、選んだ答えと正解を、それぞれ何なのかと一緒に並べる。自分の誤答を覚えているほうが、正解も残りやすい。
 */
export function AnswerCard({
	question,
	chosen,
	last,
	answerRef,
	children,
}: {
	question: Question;
	/** 選んだ選択肢。「わからない」は null */
	chosen: string | null;
	last?: QuizItem["last"];
	answerRef?: Ref<HTMLDivElement>;
	/** 正解の言葉のすぐ下に添えるもの */
	children?: ReactNode;
}) {
	const { quiz } = useCopy();
	const isCorrect = chosen === question.answer;
	const { note, rest } = contrast(question, isCorrect ? null : chosen);
	const answer = (
		<p
			className={`font-semibold text-balance text-fg-strong tracking-tight [word-break:auto-phrase] ${sizeOf(question.answer, !isCorrect)}`}
			lang="ja"
		>
			{question.answer}
		</p>
	);
	return (
		<div className="flex flex-col gap-6">
			<div className="flex flex-col gap-2">
				<Reason last={last} question={question} />
				<h2
					className={
						isCorrect
							? "text-base text-fg-muted"
							: "font-semibold text-fg-strong text-lg [word-break:auto-phrase]"
					}
					lang="ja"
				>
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
			{/* 上のバーと下のボタンに隠れない位置まで送れるようにする */}
			<div className="scroll-mt-16 scroll-mb-36" ref={answerRef}>
				{isCorrect ? (
					<div className="flex flex-col gap-4">
						<div className="motion-settle flex flex-col gap-4 starting:translate-y-3 starting:opacity-0">
							<Verdict />
							{answer}
						</div>
						{children}
						<p className="text-base text-fg" lang="ja">
							{rest}
						</p>
					</div>
				) : (
					<div className="flex flex-col">
						{chosen !== null && (
							<div className="motion-settle flex gap-3 border-line-subtle border-b pb-4 starting:translate-y-3 starting:opacity-0">
								<span className="flex size-7 shrink-0 items-center justify-center rounded-full border-2 border-danger text-danger">
									<XIcon aria-hidden="true" className="size-4" />
								</span>
								<div className="min-w-0">
									<p className="text-fg-muted text-lg">
										<span className="sr-only">{quiz.wrong}</span>
										<s className="decoration-2 decoration-danger" lang="ja">
											{chosen}
										</s>
									</p>
									{note && (
										<p className="text-base text-fg" lang="ja">
											{note}
										</p>
									)}
								</div>
							</div>
						)}
						<div
							className={`motion-settle flex gap-3 delay-150 starting:translate-y-3 starting:opacity-0 ${chosen === null ? "" : "pt-4"}`}
						>
							<span className="mt-1.5 flex size-7 shrink-0 items-center justify-center rounded-full bg-success text-surface">
								<CheckIcon
									aria-hidden="true"
									className="size-4"
									strokeWidth={3}
								/>
							</span>
							<div className="flex min-w-0 flex-col gap-2">
								{answer}
								<p className="text-base text-fg" lang="ja">
									{rest}
								</p>
							</div>
						</div>
					</div>
				)}
			</div>
		</div>
	);
}
