import { fill } from "app-kit/copy";
import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { Button, Progress } from "takibi-design-system";
import { GradeTable, ReportCard } from "~/components/report-card";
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
	selectMissing,
	subjectsOf,
} from "~/lib/report";
import { reportImage } from "~/lib/share-image";
import { pageMeta } from "~/lib/site";
import { progressStore, useHydrated } from "~/lib/store";
import { activeDays } from "~/lib/streak";

const SESSION = 10;

export const meta = pageMeta((copy) => copy.report);

/** 自分の通知表。リンクに通知表が載っていれば、それを作った人のものを見せる */
export default function ReportPage() {
	const { report } = useCopy();
	const [params] = useSearchParams();
	// prerender の HTML には検索部も成績もないので、hydration のあとに読む
	const hydrated = useHydrated();
	const shared = hydrated ? parseReport(params) : undefined;

	return (
		<div className="flex flex-col gap-6">
			<h1 className="font-semibold text-2xl text-fg-strong">
				{shared ? report.sharedTitle : report.page}
			</h1>
			{hydrated && (shared ? <Shared report={shared} /> : <Mine />)}
		</div>
	);
}

function Shared({ report }: { report: Report }) {
	const { report: text } = useCopy();
	const path = useLocalePath();
	const navigate = useNavigate();
	const subjects = subjectsOf(QUESTION_INDEX, progressStore.use());
	const started = subjects.some((s) => s.seen > 0);
	return (
		<>
			<ReportCard report={report} />
			<section className="flex flex-col gap-3">
				<h2 className="font-semibold text-fg-strong text-lg">
					{text.getYours}
				</h2>
				<p className="text-fg text-sm">
					{fill(text.getYoursLead, { count: MIN_PER_SUBJECT })}
				</p>
				{started ? (
					<Button onClick={() => navigate(path("/report"))} size="lg">
						{text.seeYours}
					</Button>
				) : (
					<StartMissing label={fill(text.tryFirst, { count: SESSION })} />
				)}
			</section>
		</>
	);
}

function Mine() {
	const { report: text } = useCopy();
	const progress = progressStore.use();
	const subjects = subjectsOf(QUESTION_INDEX, progress);
	const report = buildReport(subjects, activeDays(progress.days).length);
	if (report) return <Complete report={report} />;

	const total = EXAM_GENRE_IDS.length * MIN_PER_SUBJECT;
	const remaining = remainingCount(subjects);
	return (
		<>
			<p className="text-fg text-sm">
				{fill(text.lead, { count: MIN_PER_SUBJECT })}
			</p>
			<Progress
				label={fill(text.remaining, { count: remaining })}
				value={((total - remaining) / total) * 100}
			/>
			<StartMissing label={text.continue} />
			<section
				aria-label={text.grades}
				className="rounded-lg border border-line-subtle bg-surface-raised p-5"
			>
				<GradeTable
					rows={subjects.map((s) => ({
						grade: s.grade,
						note: fill(text.subjectRemaining, {
							count: MIN_PER_SUBJECT - s.seen,
						}),
					}))}
				/>
			</section>
		</>
	);
}

function Complete({ report }: { report: Report }) {
	const copy = useCopy();
	const path = useLocalePath();
	const image = useReportImage(report);
	return (
		<>
			<ReportCard report={report} />
			<section className="flex flex-col gap-4">
				<h2 className="font-semibold text-fg-strong text-lg">
					{copy.report.share}
				</h2>
				{image && (
					<img
						alt={copy.report.imageAlt}
						className="w-full rounded-lg border border-line-subtle"
						height={630}
						src={image.url}
						width={1200}
					/>
				)}
				<ShareButtons
					image={image?.file}
					path={path(reportPath(report))}
					text={reportText(copy, report)}
				/>
				<p className="text-fg-muted text-xs">{copy.report.linkContents}</p>
			</section>
			<p className="text-fg-muted text-sm">{copy.report.gradeRule}</p>
		</>
	);
}

function StartMissing({ label }: { label: string }) {
	const { start, pending } = useStartQuiz();
	return (
		<Button
			disabled={pending}
			onClick={() => {
				const progress = progressStore.get();
				const ids = selectMissing(
					subjectsOf(QUESTION_INDEX, progress),
					QUESTION_INDEX,
					progress,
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

/** 押してから作ると、共有メニューを開く許可が切れるブラウザがあるので、先に作っておく */
function useReportImage(report: Report) {
	const copy = useCopy();
	const [image, setImage] = useState<{ file: File; url: string }>();
	const key = reportPath(report);
	// biome-ignore lint/correctness/useExhaustiveDependencies: 中身が同じなら作り直さない
	useEffect(() => {
		let url: string | undefined;
		let cancelled = false;
		reportImage(copy, report).then(
			(blob) => {
				if (cancelled) return;
				url = URL.createObjectURL(blob);
				const file = new File([blob], "kyoyo-report.png", {
					type: blob.type,
				});
				setImage({ file, url });
			},
			// 画像がなくても、リンクは送れる
			() => {},
		);
		return () => {
			cancelled = true;
			if (url) URL.revokeObjectURL(url);
		};
	}, [copy, key]);
	return image;
}
