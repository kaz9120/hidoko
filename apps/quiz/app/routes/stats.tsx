import { useState } from "react";
import { Link as RouterLink } from "react-router";
import {
	AlertDialog,
	AlertDialogClose,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
	AlertDialogTrigger,
	Button,
	Link,
	ToggleGroup,
	ToggleGroupItem,
} from "takibi-design-system";
import { ReportLink } from "~/components/report-link";
import { percent, ShareBar } from "~/components/share-bar";
import { StudyCalendar } from "~/components/study-calendar";
import { dayKey } from "~/lib/exam";
import { EXAM_GENRES, type ExamGenreId, GENRES, genreById } from "~/lib/genres";
import {
	accuracy,
	MODE_LABELS,
	type Progress,
	tally,
	topicPriorities,
} from "~/lib/progress";
import { QUESTION_INDEX } from "~/lib/question-index";
import { pageMeta } from "~/lib/site";
import {
	goalStore,
	progressStore,
	sessionStore,
	useHydrated,
	useNow,
} from "~/lib/store";
import { commit, syncStore } from "~/lib/sync";
import {
	examShare,
	formTrends,
	SHARE_AXIS_MAX,
	TREND_YEARS,
	topicTrends,
} from "~/lib/trends";

export const meta = () =>
	pageMeta("分析", "自分の正答率と、知識検定の出題の傾向を見ます。");

export default function Stats() {
	const [view, setView] = useState("mine");
	return (
		<div className="flex flex-col gap-6">
			<h1 className="font-semibold text-2xl text-fg-strong">分析</h1>
			<ToggleGroup
				aria-label="表示する分析"
				onValueChange={(v) => {
					if (v[0]) setView(v[0]);
				}}
				size="lg"
				value={[view]}
				variant="segmented"
			>
				<ToggleGroupItem value="mine">自分の成績</ToggleGroupItem>
				<ToggleGroupItem value="exam">出題の傾向</ToggleGroupItem>
			</ToggleGroup>
			{view === "mine" ? <MyStats /> : <ExamTrends />}
		</div>
	);
}

function MyStats() {
	const progress = progressStore.use();
	const total = tally(QUESTION_INDEX, progress);
	const goal = goalStore.use();
	const now = useNow();
	const hydrated = useHydrated();
	const priorities = topicPriorities(QUESTION_INDEX, progress, examShare).slice(
		0,
		5,
	);

	return (
		<div className="flex flex-col gap-10">
			<dl className="grid grid-cols-3 gap-3">
				<Tile label="正答率" value={percent(accuracy(total))} />
				<Tile label="解いた回数" value={`${total.seen}`} />
				<Tile
					label="学習した問題"
					note={`/${total.total}`}
					value={`${total.covered}`}
				/>
			</dl>
			<ReportLink />

			{hydrated && (
				<Section title="解いた日">
					<StudyCalendar
						daily={goal.daily}
						days={progress.days}
						today={dayKey(now)}
					/>
				</Section>
			)}

			<Section
				description="出題が多いのに間違えやすい分野を、上から並べています。"
				title="先に取り組む分野"
			>
				{priorities.length === 0 ? (
					<p className="text-fg-muted text-sm">
						問題を間違えると、優先して取り組む分野がここに出ます。
					</p>
				) : (
					<ol className="divide-y divide-line-subtle rounded-lg border border-line-subtle bg-surface-raised">
						{priorities.map((p) => {
							const genre = genreById(p.genre);
							return (
								<li key={`${p.genre}/${p.topic}`}>
									<RouterLink
										className="flex min-h-14 items-center justify-between gap-3 px-4 py-3 hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-focus"
										to={`/train?genre=${p.genre}&topic=${p.topic}`}
									>
										<span className="min-w-0">
											<span className="block text-fg-strong text-sm">
												{genre.topics[p.topic]}
											</span>
											<span className="block text-fg-muted text-xs">
												{genre.name} ・ 出題の{(p.share * 100).toFixed(1)}%
											</span>
										</span>
										<span className="shrink-0 text-fg text-sm tabular-nums">
											正答率 {percent(accuracy(p.tally))}
										</span>
									</RouterLink>
								</li>
							);
						})}
					</ol>
				)}
			</Section>

			<Section title="ジャンルごとの正答率">
				{GENRES.map((genre) => {
					const t = tally(
						QUESTION_INDEX.filter((q) => q.genre === genre.id),
						progress,
					);
					return (
						<ShareBar
							key={genre.id}
							label={genre.name}
							note={`${t.covered}/${t.total}問を学習`}
							value={accuracy(t)}
							valueText={
								t.seen === 0
									? "未学習"
									: `${percent(accuracy(t))}（${t.correct}/${t.seen}）`
							}
						/>
					);
				})}
			</Section>

			<History progress={progress} />
			<ResetButton />
		</div>
	);
}

function History({ progress }: { progress: Progress }) {
	if (progress.sessions.length === 0) return null;
	const format = new Intl.DateTimeFormat("ja-JP", {
		month: "numeric",
		day: "numeric",
		hour: "2-digit",
		minute: "2-digit",
	});
	return (
		<Section title="最近の記録">
			<table className="w-full text-sm">
				<thead className="text-left text-fg-muted">
					<tr className="border-line border-b">
						<th className="py-2 font-normal">日時</th>
						<th className="py-2 font-normal">種類</th>
						<th className="py-2 text-right font-normal">正解</th>
					</tr>
				</thead>
				<tbody className="tabular-nums">
					{progress.sessions.slice(0, 10).map((s) => (
						<tr className="border-line-subtle border-b" key={s.at}>
							<td className="py-2.5">{format.format(s.at)}</td>
							<td className="py-2.5">{MODE_LABELS[s.mode]}</td>
							<td className="py-2.5 text-right">
								{s.correct}/{s.total}（{percent(s.correct / s.total)}）
							</td>
						</tr>
					))}
				</tbody>
			</table>
		</Section>
	);
}

function ResetButton() {
	const signedIn = syncStore.use().owner !== undefined;
	return (
		<AlertDialog>
			<AlertDialogTrigger
				render={<Button className="self-start" variant="ghost" />}
			>
				記録をすべて消す
			</AlertDialogTrigger>
			<AlertDialogContent>
				<AlertDialogHeader>
					<AlertDialogTitle>記録をすべて消しますか</AlertDialogTitle>
					<AlertDialogDescription>
						成績、目標、復習の予定、あとで見る問題が
						{signedIn && "、アカウントとログイン中のほかの端末からも"}
						消えます。元に戻せません。
					</AlertDialogDescription>
				</AlertDialogHeader>
				<AlertDialogFooter>
					<AlertDialogClose render={<Button variant="secondary" />}>
						やめる
					</AlertDialogClose>
					<AlertDialogClose
						onClick={() => {
							commit({ type: "reset" });
							sessionStore.set(undefined);
						}}
						render={<Button variant="danger" />}
					>
						記録を消す
					</AlertDialogClose>
				</AlertDialogFooter>
			</AlertDialogContent>
		</AlertDialog>
	);
}

function ExamTrends() {
	const years = TREND_YEARS.map((y) => `${y}年`).join("、");
	return (
		<div className="flex flex-col gap-10">
			<p className="text-fg-muted text-sm">
				{years}
				の設問、計1,500問をAIで分野に分けて数えました。公式の分類ではありません。どの年も500問で、10ジャンルから50問ずつ、
				{EXAM_GENRES[0].name}、{EXAM_GENRES[1].name}、{EXAM_GENRES[2].name}
				…の順に繰り返し出ています。
			</p>

			<Section title="問い方">
				{formTrends().map((f) => (
					<ShareBar
						key={f.id}
						label={f.label}
						max={SHARE_AXIS_MAX}
						value={f.share}
						valueText={`${percent(f.share)}（${f.count}問）`}
					/>
				))}
			</Section>

			{EXAM_GENRES.map((genre) => (
				<Section key={genre.id} title={genre.name}>
					{[...topicTrends(genre.id as ExamGenreId)]
						.sort((a, b) => b.share - a.share)
						.map((t) => (
							<ShareBar
								key={t.topic}
								label={genre.topics[t.topic]}
								max={SHARE_AXIS_MAX}
								note={TREND_YEARS.map((y, i) => `${y}年 ${t.byYear[i]}問`).join(
									" ・ ",
								)}
								value={t.share}
								valueText={percent(t.share)}
							/>
						))}
					<Link
						className="self-start text-sm"
						render={<RouterLink to={`/train?genre=${genre.id}`} />}
					>
						{genre.name}を練習する
					</Link>
				</Section>
			))}
		</div>
	);
}

function Section({
	title,
	description,
	children,
}: {
	title: string;
	description?: string;
	children: React.ReactNode;
}) {
	return (
		<section className="flex flex-col gap-4">
			<div className="space-y-1">
				<h2 className="font-semibold text-fg-strong text-lg">{title}</h2>
				{description && <p className="text-fg-muted text-sm">{description}</p>}
			</div>
			{children}
		</section>
	);
}

function Tile({
	label,
	value,
	note,
}: {
	label: string;
	value: string;
	note?: string;
}) {
	return (
		<div className="flex flex-col gap-1 rounded-lg border border-line-subtle bg-surface-raised p-3">
			<dt className="text-fg-muted text-xs">{label}</dt>
			<dd className="font-semibold text-fg-strong text-xl">
				{value}
				{note && (
					<span className="font-normal text-fg-muted text-xs">{note}</span>
				)}
			</dd>
		</div>
	);
}
