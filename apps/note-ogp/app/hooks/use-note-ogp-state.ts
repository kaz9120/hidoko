import { useCallback, useEffect, useLayoutEffect, useState } from "react";
import {
	computeNextIssue,
	computeToday,
	saveLastIssue,
} from "~/lib/issue-storage";
import { useCopy } from "~/lib/locale";
import type { Fields } from "~/lib/og-templates";
import {
	defaultsOf,
	hasStoredState,
	loadState,
	saveState,
	withSample,
} from "~/lib/storage";

export type NoteOgpStateHook = {
	state: Fields;
	update: (patch: Partial<Fields>) => void;
	reset: () => void;
	/**
	 * PNG 書き出しが成功したことを記録する。次回 reset したときに、ここで記録
	 * した vol + 1 が初期値に乗る (Issue #137)。
	 */
	recordExport: (issue: string) => void;
};

export function useNoteOgpState(): NoteOgpStateHook {
	const { sample } = useCopy();
	// 先に出した HTML と同じ見本から始め、画面に描かれる前に書きかけへ替える。
	// 最初から書きかけで描くと、HTML と食い違って React が画面を作り直す。
	const [state, setState] = useState<Fields>(() => defaultsOf(sample));
	const [isLoaded, setIsLoaded] = useState(false);
	// biome-ignore lint/correctness/useExhaustiveDependencies: 読むのは開いたときの 1 回だけ。言語の切り替えで読み直すと、大きくて保存できない画像が消える
	useLayoutEffect(() => {
		// 前の版からの移行では loadState が保存するので、先に読んでから初回かを見る
		const saved = loadState(sample);
		setState(
			hasStoredState()
				? saved
				: // 初回は、見本の固定値ではなく、前号 +1 と今日で立ち上げる
					{
						...saved,
						issue: computeNextIssue(saved.issue),
						date: computeToday(),
					},
		);
		setIsLoaded(true);
	}, []);

	useEffect(() => {
		if (isLoaded) saveState(state);
	}, [isLoaded, state]);

	// 言語を切り替えたとき、見本のままの文字も切り替える
	useEffect(() => {
		setState((s) => withSample(s, sample));
	}, [sample]);

	const update = useCallback((patch: Partial<Fields>) => {
		setState((s) => ({ ...s, ...patch }));
	}, []);

	const reset = useCallback(() => {
		// 「新しい号を作る」操作なので、issue は前号 +1、date は今月で初期化する
		// (Issue #137)。手で上書きした値は通常の保存ルートで残る。
		const defaults = defaultsOf(sample);
		setState({
			...defaults,
			issue: computeNextIssue(defaults.issue),
			date: computeToday(),
		});
	}, [sample]);

	const recordExport = useCallback((issue: string) => {
		saveLastIssue(issue);
	}, []);

	return { state, update, reset, recordExport };
}
