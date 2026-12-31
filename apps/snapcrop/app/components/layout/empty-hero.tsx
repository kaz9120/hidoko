import { ClipboardPasteIcon, FolderOpenIcon, MonitorIcon } from "lucide-react";
import { Button } from "takibi-design-system";
import logoCreamUrl from "takibi-design-system/assets/logo/mark-cream.svg?url";
import logoDarkUrl from "takibi-design-system/assets/logo/mark-dark.svg?url";
import { useImageImport } from "~/hooks/use-image-import";
import { useCopy } from "~/lib/locale";
import { useEmbers } from "~/lib/use-embers";

/**
 * 画像がまだないときに editor 全面へ出す画面。最初の一歩になる 2 つのボタンを置く。
 *
 * ドロップの実体 (document レベルの drop 監視) は useFileDrop 側にあり、
 * ここは isDragging を受けて点線枠と案内を変えるだけ。
 */
export function EmptyHero({ isDragging }: { isDragging: boolean }) {
	useEmbers();
	const { site, open } = useCopy();
	const { canCapture, isCapturing, capture, paste, openFile, fileInput } =
		useImageImport();
	return (
		<section className="snapcrop-hero-glow relative flex flex-1 items-center justify-center overflow-hidden p-5">
			<takibi-embers density={28} wind="0" glow="off" />
			<div
				className={`absolute inset-5 flex flex-col items-center justify-center gap-8 rounded-xl border-2 border-dashed px-6 text-center transition-colors ${
					isDragging ? "border-brand bg-brand/10" : "border-line"
				}`}
			>
				<div className="flex flex-col items-center gap-3">
					{/* 夜と昼でロゴを替える。data-theme を CSS で見るので、描く前に当てたテーマとずれない */}
					<img
						alt=""
						aria-hidden="true"
						className="size-16 light:hidden"
						src={logoDarkUrl}
					/>
					<img
						alt=""
						aria-hidden="true"
						className="hidden size-16 light:block"
						src={logoCreamUrl}
					/>
					<h2 className="text-balance break-keep font-bold text-2xl text-fg tracking-tight">
						{site.tagline}
					</h2>
				</div>

				<div className="flex flex-col items-center gap-3">
					<div className="flex flex-wrap justify-center gap-3">
						{canCapture && (
							<Button disabled={isCapturing} onClick={capture}>
								<MonitorIcon strokeWidth={1.75} />
								{open.capture}
							</Button>
						)}
						<Button
							onClick={openFile}
							variant={canCapture ? "secondary" : "primary"}
						>
							<FolderOpenIcon strokeWidth={1.75} />
							{open.file}
						</Button>
						<Button onClick={paste} variant="secondary">
							<ClipboardPasteIcon strokeWidth={1.75} />
							{open.paste}
						</Button>
						{fileInput}
					</div>
					{/* 出たときにボタンが動かないように、高さは空けておく */}
					<p className="min-h-5 text-brand text-sm">
						{isDragging && open.drop}
					</p>
				</div>
			</div>
		</section>
	);
}
