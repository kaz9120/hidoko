import type { Frames } from "~/lib/frames";

/** 中は書いた人のコード。返すとき（workers/talks/deck-site.ts）にも同じように閉じ込めている */
export const SANDBOX =
	"allow-scripts allow-popups allow-popups-to-escape-sandbox";

interface FrameStackProps {
	frames: Frames;
	title: string;
	className: string;
}

/** 映している版と、裏で開いている新しい版を重ねる */
export function FrameStack({ frames, title, className }: FrameStackProps) {
	const { windows } = frames;
	const first = !frames.frames.some((f) => f.shown);
	return (
		<div className={`overflow-hidden ${className}`}>
			{frames.frames.map((f) => (
				<iframe
					allow="fullscreen"
					sandbox={SANDBOX}
					// 裏で開いている間も描かせておきたいので、消さずに透かす
					className={`absolute inset-0 size-full ${f.shown || first ? "" : "pointer-events-none opacity-0"}`}
					inert={!f.shown && !first}
					key={f.version}
					ref={(el) => {
						if (el) windows.current.set(f.version, el);
						else windows.current.delete(f.version);
					}}
					src={f.src}
					title={title}
				/>
			))}
		</div>
	);
}
