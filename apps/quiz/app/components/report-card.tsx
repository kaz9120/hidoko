import { EXAM_GENRE_IDS } from "~/lib/genres";
import { useCopy } from "~/lib/locale";
import { averageGrade, type Report, remark } from "~/lib/report";

const DOTS = [1, 2, 3, 4, 5];

/** 教科ごとの評価。まだ評価のつかない教科には、代わりに note を出す */
export function GradeTable({
	rows,
}: {
	rows: { grade?: number; note?: string }[];
}) {
	const { genres, reportCard } = useCopy();
	return (
		<table className="w-full text-sm">
			<thead className="sr-only">
				<tr>
					<th>{reportCard.subject}</th>
					<th>{reportCard.grade}</th>
				</tr>
			</thead>
			<tbody>
				{EXAM_GENRE_IDS.map((genre, i) => {
					const { grade, note } = rows[i];
					return (
						<tr
							className="border-line-subtle border-b last:border-b-0"
							key={genre}
						>
							<th className="py-2.5 text-left font-normal text-fg">
								{genres[genre].name}
							</th>
							<td className="py-2.5">
								{grade === undefined ? (
									<span className="block text-right text-fg-muted">{note}</span>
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
										<span className="w-4 text-right font-semibold text-base text-fg-strong tabular-nums">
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

/** できあがった通知表 */
export function ReportCard({ report }: { report: Report }) {
	const copy = useCopy();
	const text = copy.reportCard;
	return (
		<section
			aria-label={text.label}
			className="flex flex-col gap-5 rounded-lg border border-line-subtle bg-surface-raised p-5 shadow-card"
		>
			<div className="space-y-2">
				<p className="font-semibold text-2xl text-fg-strong">
					{copy.titles[report.type]}
				</p>
				<p className="text-fg text-sm">{remark(copy, report)}</p>
			</div>
			<dl className="flex flex-wrap gap-x-8 gap-y-3">
				<div>
					<dt className="text-fg-muted text-sm">{text.accuracy}</dt>
					<dd className="font-semibold text-4xl text-brand tabular-nums">
						{report.percent}
						<span className="text-xl">%</span>
					</dd>
				</div>
				<div>
					<dt className="text-fg-muted text-sm">{text.average}</dt>
					<dd className="font-semibold text-4xl text-fg-strong tabular-nums">
						{averageGrade(report.grades).toFixed(1)}
					</dd>
				</div>
				{report.days > 0 && (
					<div>
						<dt className="text-fg-muted text-sm">{text.days}</dt>
						<dd className="font-semibold text-4xl text-fg-strong tabular-nums">
							{report.days}
							<span className="text-xl">{text.dayUnit}</span>
						</dd>
					</div>
				)}
			</dl>
			<GradeTable rows={report.grades.map((grade) => ({ grade }))} />
		</section>
	);
}
