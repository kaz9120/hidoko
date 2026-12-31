import { EXAM_GENRE_IDS } from "~/lib/genres";
import { useCopy } from "~/lib/locale";
import { MIN_PER_SUBJECT } from "~/lib/report";

const DOTS = [1, 2, 3, 4, 5];

/** 教科ごとの評価。まだ評価のつかない教科には、解いた数を出す */
export function GradeTable({
	rows,
}: {
	/** 本番の領域の順 */
	rows: { grade?: number; seen: number }[];
}) {
	const { genres, report } = useCopy();
	return (
		<table className="w-full text-sm">
			<thead className="sr-only">
				<tr>
					<th>{report.subject}</th>
					<th>{report.grade}</th>
				</tr>
			</thead>
			<tbody>
				{EXAM_GENRE_IDS.map((genre, i) => {
					const { grade, seen } = rows[i];
					return (
						<tr
							className="border-line-subtle border-b last:border-b-0"
							key={genre}
						>
							<th className="py-2.5 text-left font-normal text-fg">
								{genres[genre].name}
							</th>
							<td className="py-2.5 tabular-nums">
								{grade === undefined ? (
									<span className="block text-right text-fg-muted">
										{seen}/{MIN_PER_SUBJECT}
									</span>
								) : (
									<span className="flex items-center justify-end gap-4">
										<span aria-hidden="true" className="flex gap-1.5">
											{DOTS.map((n) => (
												<span
													className={`size-2.5 rounded-full ${n <= grade ? "bg-chart-1" : "bg-line"}`}
													key={n}
												/>
											))}
										</span>
										<span className="w-4 text-right font-semibold text-base text-fg-strong">
											{grade}
										</span>
									</span>
								)}
							</td>
						</tr>
					);
				})}
			</tbody>
		</table>
	);
}
