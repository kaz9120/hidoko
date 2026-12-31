import { fill } from "app-kit/copy";
import { useNavigate, useSearchParams } from "react-router";
import { Button, Progress } from "takibi-design-system";
import { GradeTable } from "~/components/grade-table";
import { ReportCard, useReportImage } from "~/components/report-card";
import { ShareButtons } from "~/components/share-buttons";
import { EXAM_GENRE_IDS } from "~/lib/genres";
import { useCopy, useLocalePath } from "~/lib/locale";
import { QUESTION_INDEX } from "~/lib/question-index";
import { useStartQuiz } from "~/lib/quiz-actions";
import {
	buildReport,
	MIN_PER_SUBJECT,
	parseReport,
	type Report,
	remainingCount,
	reportPath,
	reportText,
	type Subject,
	selectMissing,
	subjectsOf,
} from "~/lib/report";
import { pageMeta } from "~/lib/site";
import { progressStore, useHydrated } from "~/lib/store";

const SESSION = 10;

export const meta = pageMeta((copy) => copy.report);

/** 自分の通知表。リンクに通知表が載っていれば、それを作った人のものを見せる */
export default function ReportPage() {
	const { report: text } = useCopy();
	const [params] = useSearchParams();
	const progress = progressStore.use();
	// prerender の HTML には検索部も成績もないので、hydration のあとに読む
	const hydrated = useHydrated();
	if (!hydrated) return <h1 className="sr-only">{text.page}</h1>;

	const subjects = subjectsOf(QUESTION_INDEX, progress);
	const shared = parseReport(params);
	if (shared) return <Shared report={shared} subjects={subjects} />;
	const report = buildReport(subjects);
	return report ? (
		<Complete report={report} />
	) : (
		<Incomplete subjects={subjects} />
	);
}

function Shared({ report, subjects }: { report: Report; subjects: Subject[] }) {
	const { report: text } = useCopy();
	const path = useLocalePath();
	const navigate = useNavigate();
	return (
		<div className="flex flex-col gap-6">
			<h1 className="sr-only">{text.sharedTitle}</h1>
			<ReportCard image={useReportImage(report)} report={report} />
			{subjects.some((s) => s.seen > 0) ? (
				<Button onClick={() => navigate(path("/report"))} size="lg">
					{text.seeYours}
				</Button>
			) : (
				<StartMissing label={text.getYours} subjects={subjects} />
			)}
		</div>
	);
}

function Incomplete({ subjects }: { subjects: Subject[] }) {
	const { plan, report: text } = useCopy();
	const total = EXAM_GENRE_IDS.length * MIN_PER_SUBJECT;
	const remaining = remainingCount(subjects);
	return (
		<div className="flex flex-col gap-6">
			<h1 className="font-semibold text-2xl text-fg-strong">{text.page}</h1>
			<Progress
				label={fill(text.remaining, { count: remaining })}
				value={((total - remaining) / total) * 100}
			/>
			<StartMissing
				label={fill(plan.start, { count: Math.min(SESSION, remaining) })}
				subjects={subjects}
			/>
			<GradeTable rows={subjects} />
		</div>
	);
}

function Complete({ report }: { report: Report }) {
	const copy = useCopy();
	const path = useLocalePath();
	const image = useReportImage(report);
	return (
		<div className="flex flex-col items-center gap-6">
			<h1 className="sr-only">{copy.report.page}</h1>
			<ReportCard image={image} report={report} />
			<ShareButtons
				image={image?.file}
				path={path(reportPath(report))}
				text={reportText(copy, report)}
			/>
		</div>
	);
}

function StartMissing({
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
