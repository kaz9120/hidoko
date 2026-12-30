import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { Button, Progress } from "takibi-design-system";
import { GradeTable, ReportCard } from "~/components/report-card";
import { ShareButtons } from "~/components/share-buttons";
import { EXAM_GENRE_IDS } from "~/lib/genres";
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

export const meta = () =>
	pageMeta(
		"教養の通知表",
		"10ジャンルの4択問題を解くと、教科ごとの5段階の評価と、得意に合わせた二つ名がつきます。",
	);

/** 自分の通知表。リンクに通知表が載っていれば、それを作った人のものを見せる */
export default function ReportPage() {
	const [params] = useSearchParams();
	// prerender の HTML には検索部も成績もないので、hydration のあとに読む
	const hydrated = useHydrated();
	const shared = hydrated ? parseReport(params) : undefined;

	return (
		<div className="flex flex-col gap-6">
			<h1 className="font-semibold text-2xl text-fg-strong">
				{shared ? "届いた通知表" : "教養の通知表"}
			</h1>
			{hydrated && (shared ? <Shared report={shared} /> : <Mine />)}
		</div>
	);
}

function Shared({ report }: { report: Report }) {
	const navigate = useNavigate();
	const subjects = subjectsOf(QUESTION_INDEX, progressStore.use());
	const started = subjects.some((s) => s.seen > 0);
	return (
		<>
			<ReportCard report={report} />
			<section className="flex flex-col gap-3">
				<h2 className="font-semibold text-fg-strong text-lg">
					あなたの通知表も作れます
				</h2>
				<p className="text-fg text-sm">
					10教科を{MIN_PER_SUBJECT}
					問ずつ解くと、評価と二つ名がつきます。ログインは要りません。
				</p>
				{started ? (
					<Button onClick={() => navigate("/report")} size="lg">
						自分の通知表を見る
					</Button>
				) : (
					<StartMissing label={`まず${SESSION}問解いてみる`} />
				)}
			</section>
		</>
	);
}

function Mine() {
	const progress = progressStore.use();
	const subjects = subjectsOf(QUESTION_INDEX, progress);
	const report = buildReport(subjects, activeDays(progress.days).length);
	if (report) return <Complete report={report} />;

	const total = EXAM_GENRE_IDS.length * MIN_PER_SUBJECT;
	const remaining = remainingCount(subjects);
	return (
		<>
			<p className="text-fg text-sm">
				各教科を{MIN_PER_SUBJECT}
				問解くと、5段階の評価がつきます。全教科にそろうと、得意に合わせた二つ名がつき、人に見せられます。
			</p>
			<Progress
				label={`あと${remaining}問で完成`}
				value={((total - remaining) / total) * 100}
			/>
			<StartMissing label="足りない教科を解く" />
			<section
				aria-label="教科ごとの評価"
				className="rounded-lg border border-line-subtle bg-surface-raised p-5"
			>
				<GradeTable
					rows={subjects.map((s) => ({
						grade: s.grade,
						note: `あと${MIN_PER_SUBJECT - s.seen}問`,
					}))}
				/>
			</section>
		</>
	);
}

function Complete({ report }: { report: Report }) {
	const image = useReportImage(report);
	return (
		<>
			<ReportCard report={report} />
			<section className="flex flex-col gap-4">
				<h2 className="font-semibold text-fg-strong text-lg">人に見せる</h2>
				{image && (
					<img
						alt="人に見せる通知表の画像"
						className="w-full rounded-lg border border-line-subtle"
						height={630}
						src={image.url}
						width={1200}
					/>
				)}
				<ShareButtons
					image={image?.file}
					path={reportPath(report)}
					text={reportText(report)}
				/>
				<p className="text-fg-muted text-xs">
					リンクに入るのは、評価、正答率、学習した日の数、二つ名だけです。
				</p>
			</section>
			<p className="text-fg-muted text-sm">
				評価は、問題を初めて解いたときの正答率で決まります。5は85%以上、4は70%以上、3は55%以上、2は40%以上です。解いた数が増えると変わります。
			</p>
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
	const [image, setImage] = useState<{ file: File; url: string }>();
	const key = reportPath(report);
	// biome-ignore lint/correctness/useExhaustiveDependencies: 中身が同じなら作り直さない
	useEffect(() => {
		let url: string | undefined;
		let cancelled = false;
		reportImage(report).then(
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
	}, [key]);
	return image;
}
