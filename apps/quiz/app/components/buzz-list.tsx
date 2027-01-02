import { fill } from "app-kit/copy";
import { useCopy } from "~/lib/locale";

export interface BuzzResult {
	id: string;
	answer: string;
	correct: boolean;
	/** 問題文のどこで押したか（0〜1）。押していなければ undefined */
	at?: number;
	/** 次に復習するまでの日数。間違えた問題は 0 で、何も出さない */
	days: number;
}

/** 早押しの結果。どれだけ早く思い出せたかと、次に会う日を並べる */
export function BuzzList({ items }: { items: BuzzResult[] }) {
	const { buzz, quiz, result } = useCopy();
	return (
		<ul
			aria-label={result.answers}
			className="flex flex-col divide-y divide-line-subtle"
		>
			{items.map(({ id, answer, correct, at, days }) => (
				<li
					className="flex flex-col gap-2 py-3 [@media(max-height:700px)]:gap-1 [@media(max-height:700px)]:py-1.5"
					key={id}
				>
					<div className="flex items-baseline justify-between gap-3">
						<span
							className={`min-w-0 font-semibold text-base ${correct ? "text-fg-strong" : "text-fg-muted"}`}
							lang="ja"
						>
							{answer}
						</span>
						<span className="sr-only">
							{correct ? quiz.correct : result.wrong}
						</span>
						{days > 0 && (
							<span className="shrink-0 text-fg-muted text-sm">
								{fill(buzz.next, { days })}
							</span>
						)}
					</div>
					<div className="h-1.5 rounded-full bg-line-subtle">
						{at !== undefined && (
							<div
								aria-label={fill(buzz.at, {
									rate: `${Math.round(at * 100)}%`,
								})}
								className={`h-full rounded-full ${correct ? "bg-brand" : "bg-line-strong"}`}
								role="img"
								style={{ width: `${Math.max(at, 0.03) * 100}%` }}
							/>
						)}
					</div>
				</li>
			))}
		</ul>
	);
}
