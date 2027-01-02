import { useCopy } from "~/lib/locale";
import { Burst } from "./sparks";

/** 正解したことを、印、色、言葉の 3 つで知らせる。塗った丸にチェックが描かれ、火の粉が一度散る */
export function Verdict() {
	const { quiz } = useCopy();
	return (
		<div className="flex items-center gap-3.5">
			<span className="relative shrink-0">
				<Burst />
				<span className="motion-settle relative flex size-14 items-center justify-center rounded-full bg-success text-surface starting:scale-50">
					<svg
						aria-hidden="true"
						className="size-8"
						fill="none"
						stroke="currentColor"
						strokeLinecap="round"
						strokeLinejoin="round"
						strokeWidth={3.2}
						viewBox="0 0 24 24"
					>
						<path
							// 線が一筆で描かれる動き。pathLength を 1 にして使う
							className="transition-[stroke-dashoffset] delay-75 duration-300 [stroke-dasharray:1] starting:[stroke-dashoffset:1]"
							d="M5 12.5l4.5 4.5L19 7.5"
							pathLength={1}
						/>
					</svg>
				</span>
			</span>
			<p className="font-semibold text-2xl text-success">{quiz.correct}</p>
		</div>
	);
}
