import { fill } from "app-kit/copy";
import { useCopy } from "~/lib/locale";
import { MEMORY_STEPS } from "~/lib/progress";

/** 復習に正解したとき、どれだけ間をあけて思い出せたかと、覚えるまでの道のりを見せる */
export function MemorySteps({
	days,
	done,
	next,
}: {
	/** 前に解いてから、たった日数 */
	days: number;
	/** 確かめた段の数 */
	done: number;
	/** 次に復習するまでの日数 */
	next: number;
}) {
	const { memory } = useCopy();
	return (
		<div className="flex flex-col gap-3">
			{days > 0 && (
				<p className="font-semibold text-fg-strong text-lg">
					{fill(memory.kept, { days })}
				</p>
			)}
			<div className="flex items-center gap-4">
				<div
					aria-label={fill(memory.steps, { total: MEMORY_STEPS, done })}
					className="flex flex-1 items-center"
					role="img"
				>
					{Array.from({ length: MEMORY_STEPS }, (_, i) => i + 1).map((step) => (
						<span
							className="flex flex-1 items-center first:flex-none"
							key={step}
						>
							{step > 1 && (
								<span
									className={`h-0.5 flex-1 ${step <= done ? "bg-brand" : "bg-line"}`}
								/>
							)}
							<span
								className={`size-4 rounded-full border-2 ${step <= done ? "border-brand bg-brand" : "border-line"} ${step === done ? "motion-settle starting:scale-0" : ""}`}
							/>
						</span>
					))}
				</div>
				<p className="shrink-0 text-fg-muted text-sm">
					{fill(memory.next, { days: next })}
				</p>
			</div>
		</div>
	);
}
