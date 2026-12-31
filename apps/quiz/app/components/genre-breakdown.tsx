import { percent, ShareBar } from "~/components/share-bar";
import { GENRE_IDS, type GenreId } from "~/lib/genres";
import { useCopy } from "~/lib/locale";

/** ジャンルごとの正答率。出題のあったジャンルだけを、本番の出題順で並べる */
export function GenreBreakdown({
	results,
}: {
	results: { genre: GenreId; correct: boolean }[];
}) {
	const { genres } = useCopy();
	return (
		<div className="flex flex-col gap-4">
			{GENRE_IDS.map((genre) => {
				const own = results.filter((r) => r.genre === genre);
				if (own.length === 0) return null;
				const correct = own.filter((r) => r.correct).length;
				const rate = correct / own.length;
				return (
					<ShareBar
						key={genre}
						label={genres[genre].name}
						value={rate}
						valueText={`${correct}/${own.length} (${percent(rate)})`}
					/>
				);
			})}
		</div>
	);
}
