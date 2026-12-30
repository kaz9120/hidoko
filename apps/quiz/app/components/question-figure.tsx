import { Link } from "takibi-design-system";
import type { QuestionImage } from "~/lib/questions";

const commonsUrl = (file: string) =>
	`https://commons.wikimedia.org/wiki/File:${encodeURIComponent(file.replaceAll(" ", "_"))}`;

/**
 * 画像を見て答える問題の画像。元のファイルの名前や作者から答えが分かることがあるので、
 * 出典は答えたあとにだけ出す。
 */
export function QuestionFigure({
	questionId,
	image,
	showCredit,
}: {
	questionId: string;
	image: QuestionImage;
	showCredit: boolean;
}) {
	return (
		<figure className="flex flex-col gap-2">
			<img
				alt={image.alt}
				className="mx-auto h-auto max-h-72 w-auto max-w-full rounded-lg border border-line-subtle object-contain"
				height={image.height}
				src={`/images/${questionId}.webp`}
				width={image.width}
			/>
			{showCredit && (
				<figcaption className="text-center text-fg-muted text-xs">
					<Link external href={commonsUrl(image.file)} variant="muted">
						画像
					</Link>
					：{image.author}（
					{image.licenseUrl ? (
						<Link external href={image.licenseUrl} variant="muted">
							{image.license}
						</Link>
					) : (
						image.license
					)}
					）、大きさを変更
				</figcaption>
			)}
		</figure>
	);
}
