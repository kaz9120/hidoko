import { fill } from "app-kit/copy";
import { Button, Progress } from "takibi-design-system";
import { EXAM_GENRE_IDS } from "~/lib/genres";
import { useCopy, useLocalePath } from "~/lib/locale";
import { QUESTION_INDEX } from "~/lib/question-index";
import { useStartQuiz } from "~/lib/quiz-actions";
import {
	buildReport,
	MIN_PER_SUBJECT,
	type Report,
	remainingCount,
	reportPath,
	reportText,
	type Subject,
	selectMissing,
	subjectsOf,
} from "~/lib/report";
import { progressStore } from "~/lib/store";
import { ReportCard, useReportImage } from "./report-card";
import { ShareButtons } from "./share-buttons";

const SESSION = 10;

/** 自分の通知表と、人に送るボタン。できあがるまでは、あと何問かを出す */
export function ReportSection() {
	const progress = progressStore.use();
	const subjects = subjectsOf(QUESTION_INDEX, progress);
	const report = buildReport(subjects, progress.days);
	return report ? (
		<Complete report={report} />
	) : (
		<Incomplete subjects={subjects} />
	);
}

function Complete({ report }: { report: Report }) {
	const copy = useCopy();
	const path = useLocalePath();
	const image = useReportImage(report);
	return (
		<section aria-label={copy.report.page} className="flex flex-col gap-4">
			<ReportCard image={image} report={report} />
			<ShareButtons
				image={image?.file}
				path={path(reportPath(report))}
				text={reportText(copy, report)}
			/>
		</section>
	);
}

function Incomplete({ subjects }: { subjects: Subject[] }) {
	const { common, report: text } = useCopy();
	const total = EXAM_GENRE_IDS.length * MIN_PER_SUBJECT;
	const remaining = remainingCount(subjects);
	return (
		<section className="flex flex-col gap-4 rounded-lg border border-line-subtle bg-surface-raised p-5 shadow-card">
			<h2 className="font-semibold text-fg-strong text-lg">{text.page}</h2>
			<Progress
				label={fill(text.remaining, { count: remaining })}
				value={((total - remaining) / total) * 100}
			/>
			<StartReport
				label={fill(common.start, { count: Math.min(SESSION, remaining) })}
				subjects={subjects}
			/>
		</section>
	);
}

/** 通知表に足りない教科の問題から始めるボタン */
export function StartReport({
	label,
	subjects,
}: {
	label: string;
	subjects: Subject[];
}) {
	const { start, pending } = useStartQuiz();
	return (
		<Button
			disabled={pending}
			onClick={() => {
				const ids = selectMissing(
					subjects,
					QUESTION_INDEX,
					progressStore.get(),
					SESSION,
				);
				start({ mode: "quick", count: SESSION }, ids);
			}}
			size="lg"
		>
			{label}
		</Button>
	);
}
