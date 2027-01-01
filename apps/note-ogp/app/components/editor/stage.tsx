import { ChevronDownIcon, ChevronUpIcon } from "lucide-react";
import { type RefObject, useEffect, useRef, useState } from "react";
import { useFitScale } from "~/hooks/use-fit-scale";
import { useCopy } from "~/lib/locale";
import type { Fields } from "~/lib/og-templates";
import { Cover, FRAME_HEIGHT, FRAME_WIDTH } from "~/lib/og-templates";
import { loadTimelineOpen, saveTimelineOpen } from "~/lib/ui-state-storage";
import { TimelinePreview } from "./timeline-preview";

/**
 * 1280×670 の台紙を縮小プレビューする中央ペイン。
 *
 * `frameRef` を親に返し、PNG 書き出し時の対象 DOM とする。md 以上では親グリッド
 * の高さに contain で収め、md 未満（縦積み）では計測用 wrapper に `aspect-[1280/670]`
 * を与えて幅基準でスケールを決める。
 *
 * メインプレビューの下に、note タイムライン実寸相当の縮小プレビューを表示する。
 * 台紙が確定したタイトルのフォントサイズは Cover の `onTitleMeasured` で受け取り、
 * `onTitleFontSizeChange` で親に渡す。パネルの可読性の警告がこれを使う。
 */
export function Stage({
	fields,
	frameRef,
	onScaleChange,
	onTitleFontSizeChange,
}: {
	fields: Fields;
	frameRef: RefObject<HTMLDivElement | null>;
	onScaleChange?: (scale: number) => void;
	onTitleFontSizeChange?: (fontSize: number | null) => void;
}) {
	const { preview } = useCopy();
	const wrapRef = useRef<HTMLDivElement | null>(null);
	const scale = useFitScale(wrapRef, FRAME_WIDTH, FRAME_HEIGHT, "contain");
	const [titleFontSize, setTitleFontSize] = useState<number | null>(null);
	// タイムライン実寸プレビューの開閉状態 (Issue #139)。既定は閉じで、
	// チップで開閉する。状態は localStorage に永続化する。
	const [timelineOpen, setTimelineOpen] = useState(false);
	useEffect(() => {
		setTimelineOpen(loadTimelineOpen());
	}, []);
	useEffect(() => {
		saveTimelineOpen(timelineOpen);
	}, [timelineOpen]);

	useEffect(() => {
		onScaleChange?.(scale);
	}, [scale, onScaleChange]);
	useEffect(() => {
		onTitleFontSizeChange?.(titleFontSize);
	}, [titleFontSize, onTitleFontSizeChange]);

	// 大きさを測るまでの台紙は画面より広いので、はみ出した分で画面が横に動かないように切る
	return (
		<section className="note-ogp-stage-bg flex h-full flex-col overflow-x-clip border-b border-line md:border-r md:border-b-0">
			<div className="flex min-h-0 flex-1 flex-col items-center gap-3 p-4 md:gap-4 md:overflow-y-auto md:p-8">
				<div
					ref={wrapRef}
					className="mt-auto flex aspect-[1280/670] w-full items-center justify-center md:aspect-auto md:min-h-[180px] md:flex-1"
				>
					<div
						style={{ width: FRAME_WIDTH * scale, height: FRAME_HEIGHT * scale }}
					>
						<div
							ref={frameRef}
							className="origin-top-left overflow-hidden rounded-[4px]"
							style={{
								width: FRAME_WIDTH,
								height: FRAME_HEIGHT,
								transform: `scale(${scale})`,
								boxShadow:
									"0 24px 80px color-mix(in oklab, var(--ink-0) 60%, transparent), 0 2px 0 color-mix(in oklab, var(--ink-0) 40%, transparent), 0 0 0 1px var(--color-line)",
							}}
						>
							<Cover f={fields} onTitleMeasured={setTitleFontSize} />
						</div>
					</div>
				</div>
				<div className="mb-auto flex max-w-full flex-shrink-0 flex-col items-center gap-2">
					<button
						type="button"
						onClick={() => setTimelineOpen((open) => !open)}
						className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface/80 px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.22em] text-fg-muted transition-colors hover:border-brand/40 hover:text-fg"
						aria-expanded={timelineOpen}
					>
						{timelineOpen ? (
							<ChevronDownIcon
								aria-hidden="true"
								className="size-3"
								strokeWidth={1.75}
							/>
						) : (
							<ChevronUpIcon
								aria-hidden="true"
								className="size-3"
								strokeWidth={1.75}
							/>
						)}
						{preview.inFeed}
					</button>
					{timelineOpen && <TimelinePreview fields={fields} />}
				</div>
			</div>
		</section>
	);
}
