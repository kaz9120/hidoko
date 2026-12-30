import type { CSSProperties } from "react";

const SPARKS = [
	{ left: "12%", x: "-8px", y: "-20px", delay: "0ms" },
	{ left: "30%", x: "4px", y: "-28px", delay: "60ms" },
	{ left: "48%", x: "-3px", y: "-22px", delay: "20ms" },
	{ left: "64%", x: "6px", y: "-30px", delay: "90ms" },
	{ left: "86%", x: "8px", y: "-18px", delay: "40ms" },
];

/** 節目に一度だけ、上の縁から火の粉が散る。親に relative を付けて使う */
export function Sparks() {
	return (
		<span aria-hidden="true" className="pointer-events-none absolute inset-0">
			{SPARKS.map((s) => (
				<span
					className="motion-spark absolute top-0 size-1 rounded-full bg-chart-1"
					key={s.left}
					style={
						{
							left: s.left,
							"--spark-x": s.x,
							"--spark-y": s.y,
							"--spark-delay": s.delay,
						} as CSSProperties
					}
				/>
			))}
		</span>
	);
}
