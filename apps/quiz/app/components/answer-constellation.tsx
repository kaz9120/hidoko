import { useCallback } from "react";
import { useCopy } from "~/lib/locale";
import { drawDust, drawLine, drawStar, scattered } from "~/lib/night";
import { type Draw, NightCanvas } from "./night-canvas";

export interface AnswerStar {
	id: string;
	answer: string;
	correct: boolean;
}

/** 名前を付けて並べられる、最も多い数。これより多いときは、星だけを散らす */
const MAX_NAMED = 10;

/** 星を置くところ（横と縦を 0〜1 で表す）。左右に折り返しながら下りる */
const PLACES: [x: number, y: number][] = [
	[0.23, 0.12],
	[0.7, 0.05],
	[0.8, 0.27],
	[0.34, 0.32],
	[0.2, 0.52],
	[0.66, 0.47],
	[0.8, 0.68],
	[0.36, 0.72],
	[0.24, 0.91],
	[0.7, 0.89],
];

/** 少ないときも空の全体に広がるように、間を空けて選ぶ */
const placeOf = (i: number, count: number) =>
	PLACES[count <= 1 ? 3 : Math.round((i * (PLACES.length - 1)) / (count - 1))];

/** 今回の答えが星になり、正解した分が 1 つの星座につながる */
export function AnswerConstellation({ stars }: { stars: AnswerStar[] }) {
	const { result, quiz } = useCopy();
	const isNamed = stars.length <= MAX_NAMED;
	const draw = useCallback<Draw>(
		(c, { width, height, palette }) => {
			if (!palette.isDay) drawDust(c, palette, width, height);
			const span = Math.min(width, 560);
			const points = stars.map((star, i) => {
				const [x, y] = isNamed ? placeOf(i, stars.length) : scattered(i);
				return {
					...star,
					at: [
						(width - span) / 2 + (isNamed ? x : 0.06 + x * 0.88) * span,
						(isNamed ? y * 0.9 + 0.04 : 0.05 + y * 0.9) * height,
					] as const,
				};
			});
			if (isNamed) {
				drawLine(
					c,
					palette,
					points.filter((p) => p.correct).map((p) => p.at),
					0.35,
				);
			}
			for (const { correct, at } of points) {
				if (correct) {
					drawStar(c, palette, at[0], at[1], isNamed ? 4 : 2.2);
					continue;
				}
				c.fillStyle = palette.surface;
				c.strokeStyle = palette.dim;
				c.beginPath();
				c.arc(at[0], at[1], isNamed ? 4 : 1.6, 0, Math.PI * 2);
				c.fill();
				c.stroke();
			}
		},
		[stars, isNamed],
	);
	return (
		<div className="relative min-h-56 flex-2">
			<NightCanvas
				className="inset-y-0 left-1/2 h-full w-screen -translate-x-1/2"
				draw={draw}
			/>
			{isNamed && (
				<ul
					aria-label={result.answers}
					className="absolute inset-y-0 left-1/2 w-full max-w-[560px] -translate-x-1/2"
				>
					{stars.map(({ id, answer, correct }, i) => {
						const [x, y] = placeOf(i, stars.length);
						return (
							<li
								className={`absolute mt-3 max-w-[42%] -translate-x-1/2 truncate px-1 text-sm [text-shadow:0_0_3px_var(--color-surface),0_0_3px_var(--color-surface),0_0_6px_var(--color-surface)] ${correct ? "font-semibold text-fg-strong" : "text-fg-muted"}`}
								key={id}
								style={{
									left: `${x * 100}%`,
									top: `${(y * 0.9 + 0.04) * 100}%`,
								}}
							>
								<span lang="ja">{answer}</span>
								<span className="sr-only">
									{correct ? quiz.correct : result.wrong}
								</span>
							</li>
						);
					})}
				</ul>
			)}
		</div>
	);
}
