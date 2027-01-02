import { EyeIcon } from "lucide-react";
import { useCopy } from "~/lib/locale";
import type { Question } from "~/lib/questions";
import { QuestionFigure } from "./question-figure";

/** 設問と 4 つの選択肢。答えたあとは AnswerCard に替わる */
export function QuestionCard({
	question,
	options,
	chosen,
	disabled,
	onChoose,
	onOpen,
}: {
	question: Question;
	options: string[];
	/** 選んだ選択肢。まだなら undefined、「わからない」は null */
	chosen: string | null | undefined;
	disabled?: boolean;
	onChoose: (option: string) => void;
	/** 渡すと、答えを思い出してから選べるように、選択肢を隠す。押すと呼ぶ */
	onOpen?: () => void;
}) {
	const { genres, quiz } = useCopy();
	return (
		<div className="flex flex-col gap-6">
			<div className="flex flex-col gap-2">
				<p className="text-fg-muted text-sm">{genres[question.genre].name}</p>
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
			{onOpen ? (
				// 開いたときに画面が動かないように、選択肢と同じ大きさの伏せた札にする
				<button
					className="group relative flex flex-col gap-2.5 rounded-lg focus-visible:outline-2 focus-visible:outline-focus focus-visible:outline-offset-2"
					onClick={onOpen}
					type="button"
				>
					{options.map((option) => (
						<span
							className="block min-h-15 w-full rounded-lg border border-line border-dashed group-hover:border-line-strong group-hover:bg-surface-hover"
							key={option}
						/>
					))}
					<span className="absolute inset-0 flex items-center justify-center">
						<span className="motion-press-surface flex min-h-13 items-center gap-2.5 rounded-lg border border-line-strong bg-surface-raised px-6 font-semibold text-base text-fg-strong">
							<EyeIcon aria-hidden="true" className="size-5" />
							{quiz.open}
						</span>
					</span>
				</button>
			) : (
				<ul className="flex flex-col gap-2.5">
					{options.map((option, i) => (
						<li key={option}>
							<button
								aria-pressed={option === chosen}
								className="motion-press-surface flex min-h-15 w-full items-center gap-4 rounded-lg border border-line bg-surface-raised px-4 py-3 text-left text-base text-fg-strong hover:border-line-strong hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-focus focus-visible:outline-offset-2 aria-pressed:border-brand aria-pressed:bg-brand-soft"
								disabled={disabled}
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
