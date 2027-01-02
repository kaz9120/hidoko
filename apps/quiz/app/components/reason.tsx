import { fill } from "app-kit/copy";
import { useCopy } from "~/lib/locale";
import type { Question } from "~/lib/questions";
import type { QuizItem } from "~/lib/quiz";

/** 問題文の上の一言。復習ではなぜ出たのかを、ほかではジャンルを出す */
export function Reason({
	question,
	last,
}: {
	question: Question;
	last: QuizItem["last"];
}) {
	const { genres, memory } = useCopy();
	if (!last)
		return (
			<p className="text-fg-muted text-sm">{genres[question.genre].name}</p>
		);
	const { days, correct } = last;
	const text =
		days === 0
			? memory.missedToday
			: days === 1
				? correct
					? memory.correctYesterday
					: memory.missedYesterday
				: fill(correct ? memory.correct : memory.missed, { days });
	return <p className="font-semibold text-brand text-sm">{text}</p>;
}
