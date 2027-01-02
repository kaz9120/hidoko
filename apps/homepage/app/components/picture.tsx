import { cn } from "takibi-design-system";

type Props = {
	src: string;
	/** 縦横の比と、置く場所での大きさ */
	className?: string;
};

/**
 * 画像と言葉を組にしたリンクの並べ方。スマートフォンでは画像を左に小さく置き、
 * ページを縦に長くしない。広い画面では画像を上に置く。
 */
export const ROW =
	"group flex items-center gap-4 text-fg min-[640px]:flex-col min-[640px]:items-stretch";
export const ROW_PICTURE = "w-[132px] min-[640px]:w-auto";

/** カードの画像。隣に題名があるので、読み上げには出さない */
export function Picture({ src, className }: Props) {
	return (
		<div
			className={cn(
				"shrink-0 overflow-hidden rounded-lg border border-line-subtle bg-surface-raised transition-colors duration-200 group-hover:border-line-strong",
				className,
			)}
		>
			<img
				alt=""
				className="size-full object-cover object-top transition-transform duration-500 group-hover:scale-[1.02] motion-reduce:transition-none"
				decoding="async"
				loading="lazy"
				src={src}
			/>
		</div>
	);
}
