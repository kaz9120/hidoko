import { fill } from "app-kit/copy";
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
} from "takibi-design-system";
import { AccuracyTrend } from "~/components/accuracy-trend";
import { GenreAccuracy } from "~/components/genre-accuracy";
import { MemoryBar } from "~/components/memory-bar";
import { ReportSection } from "~/components/report-section";
import { percent } from "~/components/share-bar";
import { StudyCalendar } from "~/components/study-calendar";
import { forecast } from "~/lib/coach";
import { dayKey, EXAM } from "~/lib/exam";
import { useCopy, useLocalePath } from "~/lib/locale";
import { accuracy, tally, topicPriorities } from "~/lib/progress";
import { QUESTION_INDEX } from "~/lib/question-index";
import { pageMeta } from "~/lib/site";
import { memoryOf, weeklyAccuracy } from "~/lib/stats";
import {
	goalStore,
	progressStore,
	sessionStore,
	useHydrated,
	useNow,
} from "~/lib/store";
import { activeDays } from "~/lib/streak";
import { commit, syncStore } from "~/lib/sync";
import { examShare } from "~/lib/trends";

export const meta = pageMeta((copy) => copy.stats);

export default function Stats() {
	const { stats, genres, home, calendar } = useCopy();
	const path = useLocalePath();
	const progress = progressStore.use();
	const total = tally(QUESTION_INDEX, progress);
	const goal = goalStore.use();
	const now = useNow();
	const hydrated = useHydrated();
	const priorities = topicPriorities(QUESTION_INDEX, progress, examShare).slice(
		0,
		3,
	);
	const today = dayKey(now);
	const weeks = weeklyAccuracy(progress.days, today);
	const memory = memoryOf(progress.records);

	return (
		<div className="flex flex-col gap-10">
			<h1 className="sr-only">{stats.page}</h1>
			{hydrated && <ReportSection />}

			<dl className="grid grid-cols-2 gap-3">
				<Tile
					label={stats.forecast}
					note={total.covered > 0 ? `/${EXAM.questions}` : undefined}
					value={
						total.covered > 0
							? `${Math.round(forecast(QUESTION_INDEX, progress, goal).total)}`
							: "—"
					}
				/>
				<Tile
					label={calendar.total}
					note={calendar.unit}
					value={`${activeDays(progress.days).length}`}
				/>
			</dl>

			{hydrated && <StudyCalendar days={progress.days} today={today} />}

			{/* 1 週だけでは、線にならない */}
			{hydrated && weeks.length > 1 && (
				<Section title={stats.trend}>
					<AccuracyTrend weeks={weeks} />
				</Section>
			)}

			{Object.values(memory).some((count) => count > 0) && (
				<Section title={stats.missed}>
					<MemoryBar memory={memory} />
				</Section>
			)}

			{priorities.length > 0 && (
				<Section title={stats.focus}>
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
				</Section>
			)}

			<Section title={stats.bySubject}>
				<GenreAccuracy progress={progress} />
			</Section>

			<ResetButton />
		</div>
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

function Section({
	title,
	children,
}: {
	title: string;
	children: React.ReactNode;
}) {
	return (
		<section className="flex flex-col gap-4">
			<h2 className="font-semibold text-fg-strong text-lg">{title}</h2>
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
