import { useEffect, useState } from "react";

/** 1 文字を出すのにかける時間。声に出して読むより少し速い */
const MS_PER_CHARACTER = 95;

const prefersStill = () =>
	matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * 問題文を 1 文字ずつ出す。まだ出ていない分も場所を取り、途中で行が動かないようにする。
 * 読み上げには、初めから全体を渡す。
 */
export function TypedText({
	text,
	stop,
	onType,
}: {
	text: string;
	/** 何文字目で止めたか。まだなら null */
	stop: number | null;
	/** 何文字まで出したかを知らせる */
	onType: (count: number) => void;
}) {
	const characters = Array.from(text);
	const { length } = characters;
	const [count, setCount] = useState(
		() => stop ?? (prefersStill() ? length : 0),
	);
	const isRunning = stop === null && count < length;

	useEffect(() => onType(count), [count, onType]);
	useEffect(() => {
		if (!isRunning) return;
		const timer = setInterval(
			() => setCount((n) => Math.min(n + 1, length)),
			MS_PER_CHARACTER,
		);
		return () => clearInterval(timer);
	}, [isRunning, length]);

	return (
		<>
			<span className="sr-only">{text}</span>
			<span aria-hidden="true">
				{characters.slice(0, count).join("")}
				<span className="invisible">{characters.slice(count).join("")}</span>
			</span>
		</>
	);
}
