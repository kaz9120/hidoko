import { fill } from "app-kit/copy";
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
import { dayKey, formatTime } from "~/lib/exam";
import { EXAM_GENRE_IDS, GENRE_IDS } from "~/lib/genres";
import { useCopy, useLocale, useLocalePath } from "~/lib/locale";
import {
	accuracy,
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

export const meta = pageMeta((copy) => copy.stats);

export default function Stats() {
	const { stats } = useCopy();
	const [view, setView] = useState("mine");
	return (
		<div className="flex flex-col gap-6">
			<h1 className="font-semibold text-2xl text-fg-strong">{stats.page}</h1>
			<ToggleGroup
				aria-label={stats.show}
				onValueChange={(v) => {
					if (v[0]) setView(v[0]);
				}}
				size="lg"
				value={[view]}
				variant="segmented"
			>
				<ToggleGroupItem value="mine">{stats.mine}</ToggleGroupItem>
				<ToggleGroupItem value="exam">{stats.exam}</ToggleGroupItem>
			</ToggleGroup>
			{view === "mine" ? <MyStats /> : <ExamTrends />}
		</div>
	);
}

function MyStats() {
	const { stats, genres, home, common } = useCopy();
	const path = useLocalePath();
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
				<Tile label={stats.accuracy} value={percent(accuracy(total))} />
				<Tile label={stats.answered} value={`${total.seen}`} />
				<Tile
					label={stats.studied}
					note={`/${total.total}`}
					value={`${total.covered}`}
				/>
			</dl>
			<ReportLink />

			{hydrated && (
				<Section title={stats.calendar}>
					<StudyCalendar
						daily={goal.daily}
						days={progress.days}
						today={dayKey(now)}
					/>
				</Section>
			)}

			<Section
				description={priorities.length > 0 ? stats.focusLead : undefined}
				title={stats.focus}
			>
				{priorities.length === 0 ? (
					<p className="text-fg-muted text-sm">{stats.focusEmpty}</p>
				) : (
					<ol className="divide-y divide-line-subtle rounded-lg border border-line-subtle bg-surface-raised">
						{priorities.map((p) => {
							const genre = genres[p.genre];
							return (
								<li key={`${p.genre}/${p.topic}`}>
									<RouterLink
										className="flex min-h-14 items-center justify-between gap-3 px-4 py-3 hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-focus"
										to={path(`/train?genre=${p.genre}&topic=${p.topic}`)}
									>
										<span className="min-w-0">
											<span className="block text-fg-strong text-sm">
												{genre[p.topic]}
											</span>
											<span className="block text-fg-muted text-xs">
												{genre.name}
												{" · "}
												{fill(stats.share, {
													rate: (p.share * 100).toFixed(1),
												})}
											</span>
										</span>
										<span className="shrink-0 text-fg text-sm tabular-nums">
											{fill(home.accuracy, {
												rate: percent(accuracy(p.tally)),
											})}
										</span>
									</RouterLink>
								</li>
							);
						})}
					</ol>
				)}
			</Section>

			<Section title={stats.bySubject}>
				{GENRE_IDS.map((genre) => {
					const t = tally(
						QUESTION_INDEX.filter((q) => q.genre === genre),
						progress,
					);
					return (
						<ShareBar
							key={genre}
							label={genres[genre].name}
							note={fill(home.studied, { done: t.covered, total: t.total })}
							value={accuracy(t)}
							valueText={
								t.seen === 0
									? common.notStarted
									: `${percent(accuracy(t))} (${t.correct}/${t.seen})`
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
	const { stats, modes } = useCopy();
	const locale = useLocale();
	if (progress.sessions.length === 0) return null;
	return (
		<Section title={stats.history}>
			<table className="w-full text-sm">
				<thead className="text-left text-fg-muted">
					<tr className="border-line border-b">
						<th className="py-2 font-normal">{stats.date}</th>
						<th className="py-2 font-normal">{stats.mode}</th>
						<th className="py-2 text-right font-normal">{stats.correct}</th>
					</tr>
				</thead>
				<tbody className="tabular-nums">
					{progress.sessions.slice(0, 10).map((s) => (
						<tr className="border-line-subtle border-b" key={s.at}>
							<td className="py-2.5">{formatTime(locale, s.at)}</td>
							<td className="py-2.5">{modes[s.mode]}</td>
							<td className="py-2.5 text-right">
								{s.correct}/{s.total} ({percent(s.correct / s.total)})
							</td>
						</tr>
					))}
				</tbody>
			</table>
		</Section>
	);
}

function ResetButton() {
	const { stats, common } = useCopy();
	const signedIn = syncStore.use().owner !== undefined;
	return (
		<AlertDialog>
			<AlertDialogTrigger
				render={<Button className="self-start" variant="ghost" />}
			>
				{stats.clear}
			</AlertDialogTrigger>
			<AlertDialogContent>
				<AlertDialogHeader>
					<AlertDialogTitle>{stats.clearTitle}</AlertDialogTitle>
					<AlertDialogDescription>
						{signedIn ? stats.clearLeadSignedIn : stats.clearLead}
					</AlertDialogDescription>
				</AlertDialogHeader>
				<AlertDialogFooter>
					<AlertDialogClose render={<Button variant="secondary" />}>
						{common.cancel}
					</AlertDialogClose>
					<AlertDialogClose
						onClick={() => {
							commit({ type: "reset" });
							sessionStore.set(undefined);
						}}
						render={<Button variant="danger" />}
					>
						{stats.clearConfirm}
					</AlertDialogClose>
				</AlertDialogFooter>
			</AlertDialogContent>
		</AlertDialog>
	);
}

function ExamTrends() {
	const { stats, genres, common, questionStyles } = useCopy();
	const path = useLocalePath();
	const years = TREND_YEARS.join(common.listSeparator);
	return (
		<div className="flex flex-col gap-10">
			<p className="text-fg-muted text-sm">{fill(stats.examLead, { years })}</p>

			<Section title={stats.styles}>
				{formTrends().map((f) => (
					<ShareBar
						key={f.id}
						label={questionStyles[f.id]}
						max={SHARE_AXIS_MAX}
						value={f.share}
						valueText={`${percent(f.share)} (${f.count})`}
					/>
				))}
			</Section>

			{EXAM_GENRE_IDS.map((genre) => (
				<Section key={genre} title={genres[genre].name}>
					{[...topicTrends(genre)]
						.sort((a, b) => b.share - a.share)
						.map((t) => (
							<ShareBar
								key={t.topic}
								label={genres[genre][t.topic]}
								max={SHARE_AXIS_MAX}
								note={TREND_YEARS.map((year, i) =>
									fill(stats.byYear, { year, count: t.byYear[i] }),
								).join(" · ")}
								value={t.share}
								valueText={percent(t.share)}
							/>
						))}
					<Link
						className="self-start text-sm"
						render={<RouterLink to={path(`/train?genre=${genre}`)} />}
					>
						{fill(stats.practice, { name: genres[genre].name })}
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
