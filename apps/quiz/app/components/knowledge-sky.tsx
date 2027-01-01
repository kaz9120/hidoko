import { useCallback, useMemo } from "react";
import { GENRE_IDS } from "~/lib/genres";
import { drawGrove, drawHorizon } from "~/lib/grove";
import { drawConstellations, drawDust, drawGround } from "~/lib/night";
import type { Progress } from "~/lib/progress";
import { QUESTION_INDEX } from "~/lib/question-index";
import { GROUND } from "./campfire";
import { type Draw, NightCanvas } from "./night-canvas";

/** 解いた問題で育つ景色。夜はジャンルごとの星座、昼はジャンルごとの木になる */
export function KnowledgeSky({
	records,
	className,
}: {
	records: Progress["records"];
	className?: string;
}) {
	const genres = useMemo(() => {
		const byGenre = new Map(
			GENRE_IDS.map((id) => [id, { covered: 0, total: 0 }]),
		);
		for (const { id, genre } of QUESTION_INDEX) {
			const tally = byGenre.get(genre);
			if (!tally) continue;
			tally.total += 1;
			if (records[id]) tally.covered += 1;
		}
		return [...byGenre.values()];
	}, [records]);
	const draw = useCallback<Draw>(
		(c, { width, height, palette }) => {
			const horizon = height - GROUND;
			if (palette.isDay) {
				drawGrove(c, palette, genres, width, horizon);
			} else {
				drawDust(c, palette, width, height);
				drawConstellations(c, palette, genres, width, horizon * 0.86);
			}
			drawGround(c, palette, width / 2, horizon - 4, width, height);
			if (palette.isDay) drawHorizon(c, palette, horizon - 4, width);
		},
		[genres],
	);
	return <NightCanvas className={className} draw={draw} />;
}
