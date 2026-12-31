/** 通信量を抑える設定にしている人には、先読みをしない */
export const prefersLessData = () =>
	(navigator as { connection?: { saveData?: boolean } }).connection
		?.saveData === true;

/** 出す前に、画像をブラウザに読ませておく */
export function preloadImage(src: string) {
	if (!prefersLessData()) new Image().src = src;
}

/**
 * 文章を出す前に、その文字の書体を読ませておく。出したあとに読むと、文字の形が途中で変わる。
 * 画面の文言の分はアプリに置いてあり（fonts.css）、ここで読むのは問題や記事の文字の分。
 */
export function preloadText(text: string, weight: 400 | 700 = 400) {
	if (prefersLessData()) return;
	document.fonts.load(`${weight} 1em "LINE Seed JP"`, text).catch(() => {});
}

/** 手が空くのを待つ */
export const idle = () =>
	new Promise<void>((resolve) => {
		if ("requestIdleCallback" in window) requestIdleCallback(() => resolve());
		else setTimeout(resolve, 200);
	});

/** 次の画面が描かれるのを待つ */
export const afterPaint = () =>
	new Promise<void>((resolve) => {
		requestAnimationFrame(() => setTimeout(resolve));
	});
