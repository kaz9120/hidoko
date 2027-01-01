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

/** 正解の印から散る火の粉の数。2 つの輪に分けて、ばらけて見せる */
const BURST = Array.from({ length: 16 }, (_, i) => {
	const angle = (i / 16) * Math.PI * 2 + 0.2;
	const reach = i % 2 ? 68 : 50;
	return {
		size: i % 2 ? "size-1.5 -mt-0.75 -ml-0.75" : "size-2.5 -mt-1.25 -ml-1.25",
		x: `${Math.round(Math.cos(angle) * reach)}px`,
		y: `${Math.round(Math.sin(angle) * reach)}px`,
		delay: `${i % 2 ? 90 : 130}ms`,
	};
});

/** 正解したときに一度だけ、真ん中から四方へ火の粉が散る。親に relative を付けて使う */
export function Burst() {
	return (
		<span
			aria-hidden="true"
			className="pointer-events-none absolute top-1/2 left-1/2"
		>
			{BURST.map((s) => (
				<span
					className={`motion-spark absolute rounded-full bg-chart-1 ${s.size}`}
					key={s.x + s.y}
					style={
						{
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
