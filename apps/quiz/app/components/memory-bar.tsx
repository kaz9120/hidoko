import { useCopy } from "~/lib/locale";
import type { memoryOf } from "~/lib/stats";

const PARTS = [
	["learned", "bg-chart-1"],
	["almost", "bg-chart-1/50"],
	["notYet", "bg-line"],
] as const;

/** 間違えた問題が、どこまで身についたか */
export function MemoryBar({ memory }: { memory: ReturnType<typeof memoryOf> }) {
	const { stats } = useCopy();
	return (
		<div className="flex flex-col gap-3">
			<div
				aria-hidden="true"
				className="flex h-4 gap-0.5 overflow-hidden rounded-sm"
			>
				{PARTS.map(([id, color]) => (
					<span className={color} key={id} style={{ flexGrow: memory[id] }} />
				))}
			</div>
			<dl className="flex gap-6">
				{PARTS.map(([id, color]) => (
					<div className="flex flex-col gap-1" key={id}>
						<dt className="flex items-center gap-1.5 text-fg-muted text-xs">
							<span className={`size-2.5 rounded-sm ${color}`} />
							{stats[id]}
						</dt>
						<dd className="font-semibold text-fg-strong text-xl tabular-nums">
							{memory[id]}
						</dd>
					</div>
				))}
			</dl>
		</div>
	);
}
