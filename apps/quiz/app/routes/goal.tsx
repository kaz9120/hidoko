import { fill } from "app-kit/copy";
import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import {
	Button,
	Collapsible,
	CollapsibleContent,
	CollapsibleTrigger,
	Link,
	NumberField,
	ToggleGroup,
	ToggleGroupItem,
	toast,
} from "takibi-design-system";
import { ShareBar } from "~/components/share-bar";
import { forecast, type Goal, parseBaseline } from "~/lib/coach";
import { daysUntil, EXAM, formatDay } from "~/lib/exam";
import { EXAM_GENRE_IDS } from "~/lib/genres";
import { useCopy, useLocale, useLocalePath } from "~/lib/locale";
import { QUESTION_INDEX } from "~/lib/question-index";
import { pageMeta } from "~/lib/site";
import { goalStore, progressStore, useHydrated, useNow } from "~/lib/store";
import { commit } from "~/lib/sync";

export const meta = pageMeta((copy) => copy.goal);

const TARGETS = [350, 400, 450];
const DAILY = [30, 60, 100, 150];
/** 試験の前に、新しい問題を止めて復習と模試にあてる日数 */
const FINAL_DAYS = 7;

export default function GoalPage() {
	const copy = useCopy();
	const text = copy.goal;
	const locale = useLocale();
	const goal = goalStore.use();
	const progress = progressStore.use();
	const now = useNow();
	// 作った日の日数が HTML に残っているので、画面の準備ができるまで日数を出さない
	const hydrated = useHydrated();
	const dated = (value: string) => (hydrated ? value : "—");
	useBaselineFromLink();

	const days = daysUntil(goal.examDate, now);
	const prediction = forecast(QUESTION_INDEX, progress, goal);
	const fresh = QUESTION_INDEX.filter((q) => !progress.records[q.id]).length;
	const studyDays = Math.max(0, days - FINAL_DAYS);
	const gap = Math.max(0, Math.round(goal.target - prediction.total));
	const entryDays = daysUntil(EXAM.entryDeadline, now);
	const set = (next: Partial<Goal>) =>
		commit({ type: "goal", goal: { ...goalStore.get(), ...next } });

	return (
		<div className="flex flex-col gap-10">
			<section className="flex flex-col gap-4">
				<h1 className="font-semibold text-2xl text-fg-strong">
					{fill(text.title, { target: goal.target })}
				</h1>
				<dl className="grid grid-cols-2 gap-3">
					<Tile
						label={text.forecast}
						note={fill(text.range, {
							low: Math.round(prediction.total - prediction.margin),
							high: Math.round(prediction.total + prediction.margin),
						})}
						value={fill(text.points, { points: Math.round(prediction.total) })}
					/>
					<Tile
						label={fill(text.untilExam, { exam: copy.exam.name })}
						note={formatDay(locale, EXAM.date)}
						value={dated(
							days >= 0 ? fill(copy.plan.days, { days }) : copy.plan.examOver,
						)}
					/>
				</dl>
				<div className="space-y-1 text-fg-muted text-sm">
					<p>{gap > 0 ? fill(text.gap, { points: gap }) : text.onTrack}</p>
					<p>
						{fill(text.passing, {
							total: EXAM.passTotal,
							perSubject: EXAM.passPerGenre,
						})}
					</p>
				</div>
				{(!hydrated || entryDays >= 0) && (
					<p className="text-fg text-sm">
						{fill(text.entry, { date: formatDay(locale, EXAM.entryDeadline) })}{" "}
						<Link external href={EXAM.url}>
							{text.officialSite}
						</Link>
					</p>
				)}
			</section>

			<section className="flex flex-col gap-4">
				<h2 className="font-semibold text-fg-strong text-lg">{text.plan}</h2>
				<Choice
					label={text.target}
					onChange={(target) => set({ target })}
					format={(points) => fill(text.points, { points })}
					options={TARGETS}
					value={goal.target}
				/>
				<Choice
					label={text.daily}
					onChange={(daily) => set({ daily })}
					format={(count) => fill(text.dailyCount, { count })}
					options={DAILY}
					value={goal.daily}
				/>
				{(!hydrated || days > 0) && (
					<ol className="flex flex-col gap-3 rounded-lg border border-line-subtle bg-surface-raised p-4 text-fg text-sm">
						<li>
							<strong className="text-fg-strong">
								{fill(text.steps.before, {
									rest: FINAL_DAYS,
									days: dated(String(studyDays)),
								})}
							</strong>
							<br />
							{fill(text.steps.beforeText, {
								total: dated((goal.daily * studyDays).toLocaleString()),
								fresh: fresh.toLocaleString(),
							})}
						</li>
						<li>
							<strong className="text-fg-strong">{text.steps.weekly}</strong>
							<br />
							{text.steps.weeklyText}
						</li>
						<li>
							<strong className="text-fg-strong">
								{fill(text.steps.last, { rest: FINAL_DAYS })}
							</strong>
							<br />
							{text.steps.lastText}
						</li>
					</ol>
				)}
			</section>

			<section className="flex flex-col gap-4">
				<div className="space-y-1">
					<h2 className="font-semibold text-fg-strong text-lg">
						{text.subjects}
					</h2>
					<p className="text-fg-muted text-sm">
						{fill(text.outOf, { points: EXAM.perGenre })}
					</p>
				</div>
				{[...prediction.genres]
					.sort((a, b) => b.target - b.score - (a.target - a.score))
					.map((g) => (
						<ShareBar
							key={g.genre}
							label={copy.genres[g.genre].name}
							note={
								g.target - g.score >= 0.5
									? fill(text.subjectGap, {
											points: Math.round(g.target - g.score),
										})
									: text.subjectOnTrack
							}
							value={g.rate}
							valueText={fill(text.subjectScore, {
								score: Math.round(g.score),
								target: Math.round(g.target),
							})}
						/>
					))}
			</section>

			<BaselineForm goal={goal} key={JSON.stringify(goal.baseline)} />
		</div>
	);
}

/**
 * 「/goal#baseline=36,33,…」のリンクから、前回の成績を取り込む。
 * # より後ろはサーバーに送られないので、アクセスの記録に成績が残らない。
 * すでに成績があるときは、開いただけで書き換わらないように、取り込まない。
 */
function useBaselineFromLink() {
	const { baseline: text } = useCopy().goal;
	const path = useLocalePath();
	const { hash } = useLocation();
	const navigate = useNavigate();
	useEffect(() => {
		const value = new URLSearchParams(hash.slice(1)).get("baseline");
		if (value === null) return;
		const baseline = parseBaseline(value);
		if (!baseline) {
			toast.add({ title: text.importFailed });
		} else if (goalStore.get().baseline) {
			toast.add({ title: text.exists, description: text.existsHint });
		} else {
			commit({ type: "goal", goal: { ...goalStore.get(), baseline } });
			toast.add({ title: text.imported });
		}
		navigate(path("/goal"), { replace: true });
	}, [hash, navigate, path, text]);
}

function BaselineForm({ goal }: { goal: Goal }) {
	const copy = useCopy();
	const text = copy.goal.baseline;
	const [values, setValues] = useState<(number | null)[]>(() =>
		EXAM_GENRE_IDS.map((id) => goal.baseline?.[id] ?? null),
	);
	const complete = parseBaseline(values.map((v) => v ?? "x").join(","));
	return (
		<Collapsible>
			<CollapsibleTrigger>
				{goal.baseline ? text.edit : text.add}
			</CollapsibleTrigger>
			<CollapsibleContent>
				<div className="flex flex-col gap-4 pt-4">
					<p className="text-fg-muted text-sm">
						{fill(text.lead, { count: EXAM.perGenre })}
					</p>
					<div className="grid grid-cols-2 gap-3">
						{EXAM_GENRE_IDS.map((genre, i) => (
							<div className="flex flex-col gap-1.5" key={genre}>
								<span className="text-fg text-sm" id={`baseline-${genre}`}>
									{copy.genres[genre].name}
								</span>
								<NumberField
									aria-labelledby={`baseline-${genre}`}
									decrementLabel={text.less}
									incrementLabel={text.more}
									max={EXAM.perGenre}
									min={0}
									onValueChange={(v) =>
										setValues((all) => all.map((x, j) => (j === i ? v : x)))
									}
									value={values[i]}
								/>
							</div>
						))}
					</div>
					<Button
						className="self-start"
						disabled={!complete}
						onClick={() => {
							if (!complete) return;
							commit({
								type: "goal",
								goal: { ...goalStore.get(), baseline: complete },
							});
							toast.add({ title: text.saved });
						}}
						variant="secondary"
					>
						{text.save}
					</Button>
				</div>
			</CollapsibleContent>
		</Collapsible>
	);
}

function Choice({
	label,
	format,
	options,
	value,
	onChange,
}: {
	label: string;
	options: number[];
	format: (value: number) => string;
	value: number;
	onChange: (value: number) => void;
}) {
	return (
		<div className="flex flex-col gap-2">
			<span className="text-fg text-sm">{label}</span>
			<ToggleGroup
				aria-label={label}
				onValueChange={(v) => {
					if (v[0]) onChange(Number(v[0]));
				}}
				value={[String(value)]}
				variant="segmented"
			>
				{options.map((n) => (
					<ToggleGroupItem key={n} value={String(n)}>
						{format(n)}
					</ToggleGroupItem>
				))}
			</ToggleGroup>
		</div>
	);
}

function Tile({
	label,
	value,
	note,
}: {
	label: string;
	value: string;
	note: string;
}) {
	return (
		<div className="flex flex-col gap-1 rounded-lg border border-line-subtle bg-surface-raised p-4">
			<dt className="text-fg-muted text-xs">{label}</dt>
			<dd className="font-semibold text-2xl text-fg-strong">{value}</dd>
			<dd className="text-fg-muted text-xs">{note}</dd>
		</div>
	);
}
