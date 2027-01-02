// スライドを見る画面。縮小版の並び、いまのスライド、送るボタンと枚数を置く。
// スマートフォンでは上から、スライド、操作、並び、話すこと。パソコンでは並びを左に立てる。

import { ChevronLeft, ChevronRight } from "lucide-react";
import type { ReactNode } from "react";
import { FrameStack } from "~/components/frame-stack";
import { IconButton } from "~/components/tip";
import type { Deck } from "~/lib/deck";
import { useCopy } from "~/lib/locale";

interface DeckViewProps {
	deck: Deck;
	title: string;
	/** list は、縮小版の並びを画面いっぱいに広げて見渡す。ほかを見ている間も動かしておく */
	view: "slide" | "list" | "hidden";
	/** 枚数と同じ段の右に置く */
	tools?: ReactNode;
	/** スライドの下 */
	children?: ReactNode;
}

// スライドの下に、操作と話すことが見える高さを残す
const WIDTH =
	"mx-auto w-full md:max-w-[calc((100dvh-17.5rem)*16/9)] lg:min-w-[32rem]";

export function DeckView({
	deck,
	title,
	view,
	tools,
	children,
}: DeckViewProps) {
	const { player } = useCopy();
	const { scene, count, canGo, press } = deck;
	const aside = view === "slide" ? "" : "hidden";
	const list = view === "list";
	return (
		<div
			className={`md:h-[calc(100dvh-3.5rem)] ${
				view === "hidden"
					? "hidden"
					: list
						? ""
						: "flex flex-col md:grid md:grid-cols-[13.5rem_minmax(0,1fr)] md:grid-rows-[auto_auto_minmax(0,1fr)]"
			}`}
		>
			<FrameStack
				className={
					list
						? "relative h-[calc(100dvh-7rem)] md:h-full"
						: "relative order-3 h-20 shrink-0 border-line-subtle border-y md:order-none md:col-start-1 md:row-span-3 md:row-start-1 md:h-auto md:border-y-0 md:border-r"
				}
				frames={deck.strip}
				title={player.overview}
			/>
			<div className={`md:col-start-2 md:px-6 md:pt-5 ${aside}`}>
				<FrameStack
					className={`relative aspect-video bg-surface-sunken md:rounded-lg md:border md:border-line-subtle ${WIDTH}`}
					frames={deck.stage}
					title={title}
				/>
			</div>
			<div className={`px-2 py-2 md:col-start-2 md:px-6 ${aside}`}>
				<div className={`flex items-center gap-1 ${WIDTH}`}>
					<IconButton
						disabled={!canGo(-1)}
						keys="←"
						label={player.previous}
						onClick={() => press("previous")}
					>
						<ChevronLeft aria-hidden />
					</IconButton>
					<output className="min-w-16 text-center text-fg-muted text-sm tabular-nums">
						{scene && `${scene.scene + 1} / ${count}`}
					</output>
					<IconButton
						disabled={!canGo(1)}
						keys="→"
						label={player.next}
						onClick={() => press("next")}
					>
						<ChevronRight aria-hidden />
					</IconButton>
					<div className="ml-auto flex min-w-0 items-center">{tools}</div>
				</div>
			</div>
			<div
				className={`order-4 px-4 py-4 md:order-none md:col-start-2 md:overflow-y-auto md:px-6 md:pt-1 md:pb-6 ${aside}`}
			>
				<div className={WIDTH}>{children}</div>
			</div>
		</div>
	);
}
