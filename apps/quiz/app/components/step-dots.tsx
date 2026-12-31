/** 点で並べられる、最も多い問題の数。これより多いときは棒で出す */
export const MAX_DOTS = 20;

export type Step = "correct" | "wrong" | "answered" | "current" | "ahead";

const STYLE: Record<Step, string> = {
	correct: "bg-brand",
	wrong: "border-[1.5px] border-line-strong",
	// 模試のように、正誤をまだ見せないとき
	answered: "bg-line-strong",
	current: "bg-fg-strong ring-4 ring-brand-soft",
	ahead: "bg-line",
};

/** 1 問を 1 つの点にした進み具合。正解した分だけ火が灯る */
export function StepDots({ label, steps }: { label: string; steps: Step[] }) {
	const done = steps.filter((s) => s !== "current" && s !== "ahead").length;
	return (
		<div
			aria-label={label}
			aria-valuemax={steps.length}
			aria-valuemin={0}
			aria-valuenow={done}
			className="flex flex-1 items-center justify-between px-1.5"
			role="progressbar"
		>
			{steps.map((step, i) => (
				<span
					className={`rounded-full transition-colors duration-(--duration-base) ${steps.length > 10 ? "size-1.5" : "size-2.25"} ${STYLE[step]}`}
					// biome-ignore lint/suspicious/noArrayIndexKey: 位置が問題を表す
					key={i}
				/>
			))}
		</div>
	);
}
