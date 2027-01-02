// 作品の画面で、1 枚と数えるもの。ふつうは 1 つのシーンで、全体を 1 つのシーンで作った
// スライドでは、状態の 1 つずつが 1 枚になる。

export interface Page {
	scene: number;
	/** 状態の、はじめと終わり */
	first: number;
	last: number;
}

export function pagesOf(scenes: { steps: number }[]): Page[] {
	const [only, ...rest] = scenes;
	if (only && rest.length === 0) {
		return Array.from({ length: only.steps }, (_, step) => ({
			scene: 0,
			first: step,
			last: step,
		}));
	}
	return scenes.map(({ steps }, scene) => ({
		scene,
		first: 0,
		last: steps - 1,
	}));
}

/** その状態が何枚目か。0 から数え、なければ -1 */
export const pageAt = (pages: Page[], at: { scene: number; step: number }) =>
	pages.findIndex(
		(page) =>
			page.scene === at.scene && page.first <= at.step && at.step <= page.last,
	);
