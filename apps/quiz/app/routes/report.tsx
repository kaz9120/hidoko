import { Navigate, useNavigate, useSearchParams } from "react-router";
import { Button } from "takibi-design-system";
import { ReportCard, useReportImage } from "~/components/report-card";
import { StartReport } from "~/components/report-section";
import { useCopy, useLocalePath } from "~/lib/locale";
import { QUESTION_INDEX } from "~/lib/question-index";
import { parseReport, type Report, subjectsOf } from "~/lib/report";
import { pageMeta } from "~/lib/site";
import { progressStore, useHydrated } from "~/lib/store";

export const meta = pageMeta((copy) => copy.report);

/** 届いた通知表。自分の通知表は分析の画面にあるので、リンクに中身がなければそちらへ移す */
export default function ReportPage() {
	const { report: text } = useCopy();
	const path = useLocalePath();
	const [params] = useSearchParams();
	// prerender の HTML には検索部がないので、hydration のあとに読む
	const hydrated = useHydrated();
	if (!hydrated) return <h1 className="sr-only">{text.page}</h1>;
	const report = parseReport(params);
	return report ? (
		<Shared report={report} />
	) : (
		<Navigate replace to={path("/stats")} />
	);
}

function Shared({ report }: { report: Report }) {
	const { report: text } = useCopy();
	const path = useLocalePath();
	const navigate = useNavigate();
	const subjects = subjectsOf(QUESTION_INDEX, progressStore.use());
	return (
		<div className="flex flex-col gap-6">
			<h1 className="sr-only">{text.sharedTitle}</h1>
			<ReportCard image={useReportImage(report)} report={report} />
			{subjects.some((s) => s.seen > 0) ? (
				<Button onClick={() => navigate(path("/stats"))} size="lg">
					{text.seeYours}
				</Button>
			) : (
				<StartReport label={text.getYours} subjects={subjects} />
			)}
		</div>
	);
}
