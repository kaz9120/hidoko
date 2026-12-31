import { fill } from "app-kit/copy";
import { useEffect, useState } from "react";
import type { Copy } from "~/copy";
import { EXAM_GENRE_IDS } from "~/lib/genres";
import { useCopy } from "~/lib/locale";
import { afterPaint } from "~/lib/preload";
import { type Report, reportPath } from "~/lib/report";
import { HEIGHT, statRows, WIDTH } from "~/lib/report-layout";
import { reportImage } from "~/lib/share-image";

export interface ReportImage {
	file: File;
	url: string;
}

/** 最後に作った画像。画面を行き来するたびに作り直さない */
let latest: { copy: Copy; key: string; image: ReportImage } | undefined;

/**
 * 通知表の画像を作る。人に送るのと同じものを、そのまま画面にも出す。
 * 押してから作ると、共有メニューを開く許可が切れるブラウザがあるので、先に作っておく。
 */
export function useReportImage(report: Report) {
	const copy = useCopy();
	const [, setMade] = useState<ReportImage>();
	const key = reportPath(report);
	const isLatest = latest?.copy === copy && latest.key === key;
	// biome-ignore lint/correctness/useExhaustiveDependencies: 中身が同じなら作り直さない
	useEffect(() => {
		if (isLatest) return;
		let cancelled = false;
		// 描くのに時間がかかるので、画面を切り替えてから始める
		afterPaint()
			.then(() => (cancelled ? undefined : reportImage(copy, report)))
			.then(
				(blob) => {
					if (cancelled || !blob) return;
					if (latest) URL.revokeObjectURL(latest.image.url);
					const file = new File([blob], "kyoyo-report.png", {
						type: blob.type,
					});
					const image = { file, url: URL.createObjectURL(blob) };
					latest = { copy, key, image };
					setMade(image);
				},
				// 画像がなくても、代わりの文とリンクは残る
				() => {},
			);
		return () => {
			cancelled = true;
		};
	}, [copy, key]);
	return isLatest ? latest?.image : undefined;
}

/** できあがった通知表。画像の中の文字は読み上げられないので、同じ中身を代わりの文に入れる */
export function ReportCard({
	report,
	image,
}: {
	report: Report;
	image: ReportImage | undefined;
}) {
	const copy = useCopy();
	const alt = [
		copy.titles[report.type],
		...statRows(report).map(({ id, value }) =>
			fill(copy.report.statAlt, { ...copy.reportCard[id], value }).trim(),
		),
		...EXAM_GENRE_IDS.map(
			(id, i) => `${copy.genres[id].name} ${report.grades[i]}`,
		),
	].join(copy.common.listSeparator);
	return (
		<img
			alt={alt}
			className="h-auto w-full rounded-lg border border-line-subtle bg-surface-raised text-fg text-sm shadow-card"
			height={HEIGHT}
			src={image?.url}
			width={WIDTH}
		/>
	);
}
