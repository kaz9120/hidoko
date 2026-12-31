import { DownloadIcon, TriangleAlertIcon } from "lucide-react";
import { useId } from "react";
import {
	Accordion,
	AccordionContent,
	AccordionItem,
	AccordionTrigger,
	AlertDialog,
	AlertDialogClose,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
	AlertDialogTrigger,
	Button,
	Field,
	FieldDescription,
	FieldLabel,
	Input,
} from "takibi-design-system";
import { useCopy } from "~/lib/locale";
import type { Fields } from "~/lib/og-templates";
import { isTitleTooSmall } from "~/lib/title-readability";
import { DateField } from "./date-field";
import { ImageField } from "./image-field";
import { KumiTiles, MilestoneTiles } from "./kumi-tiles";
import { SectionTitle } from "./section-title";
import { SegmentedToggle } from "./segmented-toggle";

/**
 * v10 の ControlPanel。写真 → タイトル → レイアウト の 3 手で完成する単一フロー。
 *
 * タイトルの居場所と号数の身振りを別々に選ばせるのはやめ、成立する組みだけを
 * 並べる。文字色・スクリムの向き・ハロは写真の輝度から台紙が決めるので、
 * ユーザーは意匠の判断をしない。手順や自動処理を画面で説明せず、操作そのもので
 * 伝える（説明文を置くとユーザーは読んでから触ることになる）。
 *
 * 並び順：写真 → タイトル（号数と日付を含む）→ レイアウト（通常 / 節目の
 * 切替とタイル、暗幕）→ プロジェクト（連載の固定情報・accordion）。
 */
export function ControlPanel({
	state,
	update,
	reset,
	onDownload,
	busy,
	titleFontSize,
}: {
	state: Fields;
	update: (patch: Partial<Fields>) => void;
	reset: () => void;
	onDownload: () => void;
	busy: boolean;
	/** 台紙が確定したタイトルのフォントサイズ。可読性の警告に使う */
	titleFontSize: number | null;
}) {
	return (
		<aside className="flex h-full flex-col overflow-hidden border-line border-l bg-surface-raised">
			<div className="flex-1 overflow-y-auto px-6 py-5">
				<PhotoSection state={state} update={update} />
				<TitleSection
					state={state}
					update={update}
					titleFontSize={titleFontSize}
				/>
				<IssueSection state={state} update={update} />
				<LayoutSection state={state} update={update} />
				<ProjectSection state={state} update={update} />
			</div>
			<PanelFooter
				onDownload={onDownload}
				busy={busy}
				canDownload={!!state.title}
				onReset={reset}
			/>
		</aside>
	);
}

/** 号数・日付などの小さな見出し。等幅の大文字で、本文のラベルより一段控える */
const MARK_LABEL = "font-mono text-[10px] uppercase tracking-[0.22em]";

/**
 * ボタンの集まり（SegmentedToggle）に付ける見出し。label 要素で結べる相手が
 * ないので、id を渡して aria-labelledby から参照させる。
 */
function FieldTitle({ id, children }: { id: string; children: string }) {
	return (
		<div id={id} className={`${MARK_LABEL} font-medium text-fg-strong`}>
			{children}
		</div>
	);
}

// ── 写真 ──────────────────────────────────────────────
function PhotoSection({
	state,
	update,
}: {
	state: Fields;
	update: (patch: Partial<Fields>) => void;
}) {
	const { photo } = useCopy();
	return (
		<>
			<SectionTitle>{photo.heading}</SectionTitle>
			<Field className="mb-3.5">
				<ImageField
					value={state.image}
					onChange={(v) => update({ image: v })}
				/>
			</Field>
		</>
	);
}

// ── タイトル ──────────────────────────────────────────

// 和文の判定に使う範囲（かな・カタカナ・漢字・全角記号・半角カナ）
const CJK = /[　-ヿ㐀-鿿豈-﫿ｦ-ﾟ]/;

/**
 * 貼り付けで混ざった改行を畳む。台紙が禁則つきで折るので、タイトルに改行は
 * 要らない。和文どうしは詰め、欧文の語が隣り合うときだけ空白でつなぐ
 * （「夜更けに\nコードを書く」に空白が入ると台紙に隙間として出るため）。
 */
export function collapseTitleNewlines(value: string): string {
	return value.replace(/[ \t]*\r?\n[ \t]*/g, (match, offset: number) => {
		const before = value[offset - 1] ?? "";
		const after = value[offset + match.length] ?? "";
		if (!before || !after) return "";
		return CJK.test(before) || CJK.test(after) ? "" : " ";
	});
}

/** 号数は数字だけ。全角で打たれても半角に直してから受ける */
export function normalizeIssue(value: string): string {
	return value
		.replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
		.replace(/[^\d]/g, "");
}

function TitleSection({
	state,
	update,
	titleFontSize,
}: {
	state: Fields;
	update: (patch: Partial<Fields>) => void;
	titleFontSize: number | null;
}) {
	const { title, sample } = useCopy();
	// タイトルがタイムラインで潰れるときだけ出す。直せる場所はここ
	const tooSmall = state.title && isTitleTooSmall(titleFontSize);
	return (
		<>
			<SectionTitle>{title.heading}</SectionTitle>
			<Field className="mb-3.5">
				<FieldLabel className="sr-only">{title.heading}</FieldLabel>
				<Input
					value={state.title}
					onChange={(e) =>
						update({ title: collapseTitleNewlines(e.target.value) })
					}
					placeholder={sample.title}
				/>
				<div className="flex items-start gap-3">
					{tooSmall && (
						<p
							role="status"
							className="flex items-start gap-1.5 text-xs leading-relaxed text-warning"
						>
							<TriangleAlertIcon
								aria-hidden="true"
								className="mt-0.5 size-3.5 flex-shrink-0"
							/>
							<span>{title.tooSmall}</span>
						</p>
					)}
					<FieldDescription className="ml-auto shrink-0 tabular-nums">
						{state.title.length}
					</FieldDescription>
				</div>
			</Field>
		</>
	);
}

// ── vol. / 日付（見出しは置かない。各入力のラベルで足りる）─────
function IssueSection({
	state,
	update,
}: {
	state: Fields;
	update: (patch: Partial<Fields>) => void;
}) {
	const { title } = useCopy();
	return (
		<div className="mb-1 grid grid-cols-2 gap-2.5">
			<Field>
				<FieldLabel className={MARK_LABEL}>{title.issue}</FieldLabel>
				<Input
					value={state.issue}
					onChange={(e) => update({ issue: normalizeIssue(e.target.value) })}
					placeholder="042"
					inputMode="numeric"
					className="font-mono"
				/>
			</Field>
			<Field>
				<FieldLabel className={MARK_LABEL}>{title.date}</FieldLabel>
				<DateField value={state.date} onChange={(date) => update({ date })} />
			</Field>
		</div>
	);
}

// ── レイアウト ────────────────────────────────────────
//   通常 / 節目の切替をタイルの真上に置く。切り替えると同じ場所のタイルが
//   入れ替わるので、2 つの関係は文字で説明しなくても動きで伝わる。
function LayoutSection({
	state,
	update,
}: {
	state: Fields;
	update: (patch: Partial<Fields>) => void;
}) {
	const { layout } = useCopy();
	const dimLabelId = useId();
	const milestone = state.mode === "milestone";
	return (
		<>
			<SectionTitle>{layout.heading}</SectionTitle>
			<Field className="mb-3">
				<SegmentedToggle
					label={layout.kind}
					value={milestone}
					offLabel={layout.regular}
					onLabel={layout.milestone}
					onChange={(next) => update({ mode: next ? "milestone" : "normal" })}
				/>
			</Field>
			{milestone ? (
				<MilestoneTiles
					value={state.milestone}
					onSelect={(next) => update({ milestone: next })}
				/>
			) : (
				<>
					<KumiTiles value={state.kumi} onSelect={(kumi) => update({ kumi })} />
					<Field className="mt-4 mb-1">
						<FieldTitle id={dimLabelId}>{layout.darken}</FieldTitle>
						<SegmentedToggle
							labelledBy={dimLabelId}
							value={state.scrim}
							offLabel={layout.darkenAuto}
							onLabel={layout.darkenAlways}
							onChange={(scrim) => update({ scrim })}
						/>
					</Field>
				</>
			)}
		</>
	);
}

// ── プロジェクト（連載の固定情報）──────────────────
function ProjectSection({
	state,
	update,
}: {
	state: Fields;
	update: (patch: Partial<Fields>) => void;
}) {
	const { series } = useCopy();
	const markLabelId = useId();
	return (
		<Accordion className="mt-5">
			<AccordionItem value="project">
				<AccordionTrigger className="font-mono text-[10px] uppercase tracking-[0.22em] text-fg-muted">
					{series.heading}
				</AccordionTrigger>
				<AccordionContent className="pt-2">
					<Field className="mb-3.5">
						<FieldLabel className={MARK_LABEL}>{series.brand}</FieldLabel>
						<Input
							value={state.brand}
							onChange={(e) => update({ brand: e.target.value })}
						/>
					</Field>
					<Field>
						<FieldTitle id={markLabelId}>{series.mark}</FieldTitle>
						<SegmentedToggle
							labelledBy={markLabelId}
							value={!state.showMark}
							offLabel={series.show}
							onLabel={series.hide}
							onChange={(hidden) => update({ showMark: !hidden })}
						/>
					</Field>
				</AccordionContent>
			</AccordionItem>
		</Accordion>
	);
}

function PanelFooter({
	onDownload,
	busy,
	canDownload,
	onReset,
}: {
	onDownload: () => void;
	busy: boolean;
	canDownload: boolean;
	onReset: () => void;
}) {
	const { save, reset } = useCopy();
	return (
		<footer className="flex flex-shrink-0 flex-col gap-2 border-line border-t bg-surface-raised px-6 pt-4 pb-5">
			<Button
				type="button"
				size="lg"
				onClick={onDownload}
				disabled={busy || !canDownload}
				className="w-full justify-center"
			>
				<span className="flex items-center gap-2">
					<DownloadIcon className="size-4" />
					{busy ? save.saving : save.download}
				</span>
			</Button>
			<AlertDialog>
				<AlertDialogTrigger
					render={
						<Button
							type="button"
							variant="secondary"
							className="w-full justify-center font-mono text-[10px] uppercase tracking-[0.22em] text-fg-muted"
						/>
					}
				>
					{reset.button}
				</AlertDialogTrigger>
				<AlertDialogContent>
					<AlertDialogHeader>
						<AlertDialogTitle>{reset.title}</AlertDialogTitle>
						<AlertDialogDescription>{reset.body}</AlertDialogDescription>
					</AlertDialogHeader>
					<AlertDialogFooter>
						<AlertDialogClose render={<Button variant="ghost" />}>
							{reset.cancel}
						</AlertDialogClose>
						<AlertDialogClose
							render={<Button variant="danger" />}
							onClick={onReset}
						>
							{reset.button}
						</AlertDialogClose>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>
		</footer>
	);
}
