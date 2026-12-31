import { fill } from "app-kit/copy";
import { useEffect, useState } from "react";
import { EXAM_GENRE_IDS } from "~/lib/genres";
import { useCopy } from "~/lib/locale";
import { type Report, reportPath } from "~/lib/report";
import { HEIGHT, statRows, WIDTH } from "~/lib/report-layout";
import { reportImage } from "~/lib/share-image";

export interface ReportImage {
	file: File;
	url: string;
}

/**
 * 通知表の画像を作る。人に送るのと同じものを、そのまま画面にも出す。
 * 押してから作ると、共有メニューを開く許可が切れるブラウザがあるので、先に作っておく。
 */
export function useReportImage(report: Report) {
	const copy = useCopy();
	const [image, setImage] = useState<ReportImage>();
	const key = reportPath(report);
	// biome-ignore lint/correctness/useExhaustiveDependencies: 中身が同じなら作り直さない
	useEffect(() => {
		let url: string | undefined;
		let cancelled = false;
		reportImage(copy, report).then(
			(blob) => {
				if (cancelled) return;
				url = URL.createObjectURL(blob);
				const file = new File([blob], "kyoyo-report.png", {
					type: blob.type,
				});
				setImage({ file, url });
			},
			// 画像がなくても、代わりの文とリンクは残る
			() => {},
		);
		return () => {
			cancelled = true;
			if (url) URL.revokeObjectURL(url);
		};
	}, [copy, key]);
	return image;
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
