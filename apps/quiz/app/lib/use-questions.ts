import { useEffect, useState } from "react";
import type { GenreId } from "./genres";
import { genresOf, isGenreLoaded, loadGenre } from "./questions";

export type QuestionsState = "loading" | "ready" | "error";

/** ids の問題を読み込む。ready になったら loadedQuestion で引ける */
export function useQuestions(ids: string[]) {
	const genres = genresOf(ids);
	const key = genres.join(",");
	const [settled, setSettled] = useState<{
		key: string;
		state: QuestionsState;
	}>();
	const [attempt, setAttempt] = useState(0);

	// biome-ignore lint/correctness/useExhaustiveDependencies: attempt は読み直しの合図
	useEffect(() => {
		let cancelled = false;
		const settle = (state: QuestionsState) => {
			if (!cancelled) setSettled({ key, state });
		};
		const genres = key === "" ? [] : (key.split(",") as GenreId[]);
		Promise.all(genres.map(loadGenre)).then(
			() => settle("ready"),
			() => settle("error"),
		);
		return () => {
			cancelled = true;
		};
	}, [key, attempt]);

	// 先に読んであれば、読み込み中の表示を挟まずに出す
	const state: QuestionsState = genres.every(isGenreLoaded)
		? "ready"
		: settled?.key === key
			? settled.state
			: "loading";
	return {
		state,
		retry: () => {
			setSettled(undefined);
			setAttempt((n) => n + 1);
		},
	};
}
