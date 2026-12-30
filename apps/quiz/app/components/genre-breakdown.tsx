import { percent, ShareBar } from "~/components/share-bar";
import { GENRES, type GenreId } from "~/lib/genres";

/** ジャンルごとの正答率。出題のあったジャンルだけを、本番の出題順で並べる */
export function GenreBreakdown({
	results,
}: {
	results: { genre: GenreId; correct: boolean }[];
}) {
	return (
		<div className="flex flex-col gap-4">
			{GENRES.map((genre) => {
				const own = results.filter((r) => r.genre === genre.id);
				if (own.length === 0) return null;
				const correct = own.filter((r) => r.correct).length;
				const rate = correct / own.length;
				return (
					<ShareBar
						key={genre.id}
						label={genre.name}
						value={rate}
						valueText={`${correct}/${own.length}（${percent(rate)}）`}
					/>
				);
			})}
		</div>
	);
}
