import { Fill } from "app-kit/copy";
import { useCopy } from "~/lib/locale";
import { Burst } from "./sparks";

/** 線が一筆で描かれる動き。pathLength を 1 にして使う */
const DRAWN =
	"[stroke-dasharray:1] transition-[stroke-dashoffset] duration-300 starting:[stroke-dashoffset:1]";

/**
 * 正解か不正解かを、印、色、言葉の 3 つで知らせる。
 * 正解は塗った丸にチェックが描かれ、火の粉が一度散る。不正解は線の丸だけで、静かに出す。
 */
export function Verdict({
	isCorrect,
	chosen,
}: {
	isCorrect: boolean;
	chosen: string;
}) {
	const { quiz, result } = useCopy();
	return (
		<div className="flex items-center gap-3.5">
			<span className="relative shrink-0">
				{isCorrect && <Burst />}
				<span
					className={`relative flex size-14 items-center justify-center rounded-full ${
						isCorrect
							? "motion-settle bg-success text-surface starting:scale-50"
							: "border-2 border-danger text-danger"
					}`}
				>
					<svg
						aria-hidden="true"
						className="size-8"
						fill="none"
						stroke="currentColor"
						strokeLinecap="round"
						strokeLinejoin="round"
						strokeWidth={isCorrect ? 3.2 : 2.4}
						viewBox="0 0 24 24"
					>
						<path
							className={isCorrect ? `${DRAWN} delay-75` : undefined}
							d={isCorrect ? "M5 12.5l4.5 4.5L19 7.5" : "M7 7l10 10M17 7L7 17"}
							pathLength={isCorrect ? 1 : undefined}
						/>
					</svg>
				</span>
			</span>
			<div className="flex min-w-0 flex-col">
				<p
					className={`font-semibold text-2xl ${isCorrect ? "text-success" : "text-danger"}`}
				>
					{isCorrect ? quiz.correct : quiz.wrong}
				</p>
				{!isCorrect && (
					<p className="text-fg-muted text-sm">
						<Fill
							text={result.chose}
							values={{ answer: <span lang="ja">{chosen}</span> }}
						/>
					</p>
				)}
			</div>
		</div>
	);
}
