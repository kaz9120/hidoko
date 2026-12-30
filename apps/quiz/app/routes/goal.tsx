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
import { daysUntil, EXAM } from "~/lib/exam";
import { EXAM_GENRE_IDS, EXAM_GENRES, genreById } from "~/lib/genres";
import { QUESTION_INDEX } from "~/lib/question-index";
import { pageMeta } from "~/lib/site";
import { goalStore, progressStore, useHydrated, useNow } from "~/lib/store";
import { commit } from "~/lib/sync";

export const meta = () =>
	pageMeta("目標", "目標の点と予想得点から、試験までの学習計画を立てます。");

const TARGETS = [350, 400, 450];
const DAILY = [30, 60, 100, 150];
/** 試験の前に、新しい問題を止めて復習と模試にあてる日数 */
const FINAL_DAYS = 7;

export default function GoalPage() {
	const goal = goalStore.use();
	const progress = progressStore.use();
	const now = useNow();
	// 作った日の日数が HTML に残っているので、画面の準備ができるまで日数を出さない
	const hydrated = useHydrated();
	const dated = (text: string) => (hydrated ? text : "—");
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
					目標{goal.target}点
				</h1>
				<dl className="grid grid-cols-2 gap-3">
					<Tile
						label="予想得点の目安"
						note={`およそ${Math.round(prediction.total - prediction.margin)}〜${Math.round(prediction.total + prediction.margin)}点`}
						value={`${Math.round(prediction.total)}点`}
					/>
					<Tile
						label={`${EXAM.name}まで`}
						note="2027年2月7日（日）"
						value={dated(days >= 0 ? `${days}日` : "終了")}
					/>
				</dl>
				<p className="text-fg-muted text-sm">
					{gap > 0
						? `目標まであと${gap}点です。`
						: "目標に届く見込みです。このまま続けましょう。"}
					合格には、全体で{EXAM.passTotal}点以上と、どの領域も
					{EXAM.passPerGenre}点以上が必要です。
				</p>
				{(!hydrated || entryDays >= 0) && (
					<p className="text-fg text-sm">
						申し込みの締め切りは2027年1月14日（木）です。
						<Link external href={EXAM.url}>
							公式サイト
						</Link>
					</p>
				)}
			</section>

			<section className="flex flex-col gap-4">
				<h2 className="font-semibold text-fg-strong text-lg">学習の計画</h2>
				<Choice
					label="目標の点"
					onChange={(target) => set({ target })}
					options={TARGETS}
					unit="点"
					value={goal.target}
				/>
				<Choice
					label="1日に解く数"
					onChange={(daily) => set({ daily })}
					options={DAILY}
					unit="問"
					value={goal.daily}
				/>
				{(!hydrated || days > 0) && (
					<ol className="flex flex-col gap-3 rounded-lg border border-line-subtle bg-surface-raised p-4 text-fg text-sm">
						<li>
							<strong className="text-fg-strong">
								試験の{FINAL_DAYS}日前まで（あと{dated(String(studyDays))}日）
							</strong>
							<br />
							毎日「今日の学習」を{goal.daily}問解きます。合わせて約
							{dated((goal.daily * studyDays).toLocaleString())}
							問です。まだ解いていない問題は{fresh.toLocaleString()}問あります。
						</li>
						<li>
							<strong className="text-fg-strong">週に1回</strong>
							<br />
							100問の模試で、1問13秒の速さに慣れます。
						</li>
						<li>
							<strong className="text-fg-strong">最後の{FINAL_DAYS}日間</strong>
							<br />
							500問の模試を1回以上解き、復習と時事に絞ります。
						</li>
					</ol>
				)}
				<p className="text-fg-muted text-sm">
					「今日の学習」は、時期の来た復習、時事、点を伸ばせる余地の大きい領域の新しい問題を混ぜて出します。
				</p>
			</section>

			<section className="flex flex-col gap-4">
				<div className="space-y-1">
					<h2 className="font-semibold text-fg-strong text-lg">
						領域ごとの予想と目標
					</h2>
					<p className="text-fg-muted text-sm">
						50点満点です。目標に足りない点は、まだ伸ばせる領域ほど多く割り振っています。
					</p>
				</div>
				{[...prediction.genres]
					.sort((a, b) => b.target - b.score - (a.target - a.score))
					.map((g) => (
						<ShareBar
							key={g.genre}
							label={genreById(g.genre).name}
							note={
								g.target - g.score >= 0.5
									? `あと${Math.round(g.target - g.score)}点`
									: "目標に届く見込み"
							}
							value={g.rate}
							valueText={`${Math.round(g.score)}点 → 目標${Math.round(g.target)}点`}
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
	const { hash } = useLocation();
	const navigate = useNavigate();
	useEffect(() => {
		const text = new URLSearchParams(hash.slice(1)).get("baseline");
		if (text === null) return;
		const baseline = parseBaseline(text);
		if (!baseline) {
			toast.add({ title: "成績を取り込めませんでした" });
		} else if (goalStore.get().baseline) {
			toast.add({
				title: "前回の成績がすでに入っています",
				description: "変えるときは「前回の成績を直す」を開いてください",
			});
		} else {
			commit({ type: "goal", goal: { ...goalStore.get(), baseline } });
			toast.add({ title: "前回の成績を取り込みました" });
		}
		navigate("/goal", { replace: true });
	}, [hash, navigate]);
}

function BaselineForm({ goal }: { goal: Goal }) {
	const [values, setValues] = useState<(number | null)[]>(() =>
		EXAM_GENRE_IDS.map((id) => goal.baseline?.[id] ?? null),
	);
	const complete = parseBaseline(values.map((v) => v ?? "x").join(","));
	return (
		<Collapsible>
			<CollapsibleTrigger>
				前回の成績を{goal.baseline ? "直す" : "入れる"}
			</CollapsibleTrigger>
			<CollapsibleContent>
				<div className="flex flex-col gap-4 pt-4">
					<p className="text-fg-muted text-sm">
						領域ごとの正解数（50問中）を入れると、解き始めから予想得点が実力に近くなります。
					</p>
					<div className="grid grid-cols-2 gap-3">
						{EXAM_GENRES.map((genre, i) => (
							<div className="flex flex-col gap-1.5" key={genre.id}>
								<span className="text-fg text-sm" id={`baseline-${genre.id}`}>
									{genre.name}
								</span>
								<NumberField
									aria-labelledby={`baseline-${genre.id}`}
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
							toast.add({ title: "前回の成績を保存しました" });
						}}
						variant="secondary"
					>
						成績を保存する
					</Button>
				</div>
			</CollapsibleContent>
		</Collapsible>
	);
}

function Choice({
	label,
	options,
	unit,
	value,
	onChange,
}: {
	label: string;
	options: number[];
	unit: string;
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
						{n}
						{unit}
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
