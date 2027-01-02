// 発表の前に、全部の状態の画像と書体を読んでおく。会場の回線が遅くても切れても、最後まで見せられる。

import { Component, type ReactNode, useEffect, useState } from "react";
import { StaticFrame } from "./scene";
import type { TalkDef } from "./types";

/** 読んだものを、ページを開いている間は手放さない。閉じ込めた枠の中では、ブラウザの保存に頼れない */
const kept: HTMLElement[] = [];

export function keepAssets(urls: string[]) {
	for (const url of urls) {
		const isVideo = /\.mp4$/i.test(url);
		const element = document.createElement(isVideo ? "video" : "img");
		if (element instanceof HTMLVideoElement) element.preload = "auto";
		element.src = url;
		kept.push(element);
	}
}

/** 先に描いて起きたエラーは、ここで止める。話している途中で、全体を巻き込まない */
class Silent extends Component<{ children: ReactNode }> {
	override state = { failed: false };
	static getDerivedStateFromError() {
		return { failed: true };
	}
	override render() {
		return this.state.failed ? null : this.props.children;
	}
}

/**
 * 日本語の書体は文字ごとに細かく分かれていて、その文字が初めて画面に出るときに読まれる。
 * 見えない所で 1 状態ずつ描き、使う分だけを先に読ませる
 */
export function Warmup({ talk }: { talk: TalkDef }) {
	const [at, setAt] = useState(0);
	const states = talk.scenes.flatMap((s, index) =>
		Array.from({ length: s.steps }, (_, step) => ({ index, step })),
	);
	const state = states[at];
	useEffect(() => {
		if (!state) return;
		const id = setTimeout(() => setAt(at + 1), 60);
		return () => clearTimeout(id);
	}, [at, state]);
	return (
		state && (
			<div aria-hidden className="warmup" inert>
				<Silent key={at}>
					<StaticFrame talk={talk} {...state} />
				</Silent>
			</div>
		)
	);
}
