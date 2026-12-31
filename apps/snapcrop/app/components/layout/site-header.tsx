import {
	ClipboardPasteIcon,
	FolderOpenIcon,
	type LucideIcon,
	MonitorIcon,
	Redo2Icon,
	Undo2Icon,
} from "lucide-react";
import { useEffect } from "react";
import {
	Button,
	Tooltip,
	TooltipContent,
	TooltipTrigger,
} from "takibi-design-system";
import logoCreamUrl from "takibi-design-system/assets/logo/mark-cream.svg?url";
import logoDarkUrl from "takibi-design-system/assets/logo/mark-dark.svg?url";
import { HelpDialog } from "~/components/help-dialog";
import { ExportActions } from "~/components/layout/export-actions";
import { ShareButton } from "~/components/layout/share-button";
import { ZoomControl } from "~/components/layout/zoom-control";
import { ThemeToggle } from "~/components/theme-toggle";
import { useSnapcrop } from "~/contexts/snapcrop-context";
import { useImageImport } from "~/hooks/use-image-import";
import { isInputTarget } from "~/lib/input-target";
import { useCopy } from "~/lib/locale";

export function SiteHeader() {
	const { image, canUndo, canRedo, undo, redo } = useSnapcrop();
	const { open, header } = useCopy();
	const { canCapture, isCapturing, capture, paste, openFile, fileInput } =
		useImageImport();

	// Cmd/Ctrl+Z で undo、Cmd/Ctrl+Shift+Z または Cmd/Ctrl+Y で redo
	useEffect(() => {
		const handler = (event: globalThis.KeyboardEvent) => {
			if (isInputTarget(event.target)) return;
			const meta = event.metaKey || event.ctrlKey;
			if (!meta) {
				return;
			}
			if (event.key === "z" && !event.shiftKey) {
				event.preventDefault();
				undo();
			} else if ((event.key === "z" && event.shiftKey) || event.key === "y") {
				event.preventDefault();
				redo();
			}
		};
		document.addEventListener("keydown", handler);
		return () => document.removeEventListener("keydown", handler);
	}, [undo, redo]);

	return (
		<header className="sticky top-0 z-30 flex flex-wrap items-center gap-2 border-line border-b bg-surface/95 px-3 py-2 backdrop-blur md:px-4">
			<h1 className="flex items-center gap-2 font-semibold text-fg text-lg">
				{/* 夜と昼でロゴを替える。data-theme を CSS で見るので、描く前に当てたテーマとずれない */}
				<img
					alt=""
					aria-hidden="true"
					className="size-6 light:hidden"
					src={logoDarkUrl}
				/>
				<img
					alt=""
					aria-hidden="true"
					className="hidden size-6 light:block"
					src={logoCreamUrl}
				/>
				snapcrop
			</h1>

			{/* 画像がないうちは、使えない道具を並べない。取り込みのボタンは画面の中央にある */}
			{image && (
				<>
					<Divider />

					<TooltipIconButton
						disabled={!canCapture || isCapturing}
						icon={MonitorIcon}
						label={canCapture ? open.capture : open.captureUnavailable}
						onClick={capture}
					/>
					<TooltipIconButton
						icon={ClipboardPasteIcon}
						label={`${open.paste} (⌘V)`}
						onClick={paste}
					/>
					<TooltipIconButton
						icon={FolderOpenIcon}
						label={open.file}
						onClick={openFile}
					/>
					{fileInput}

					<Divider />

					<ZoomControl />
					<TooltipIconButton
						disabled={!canUndo}
						icon={Undo2Icon}
						label={`${header.undo} (⌘Z)`}
						onClick={undo}
					/>
					<TooltipIconButton
						disabled={!canRedo}
						icon={Redo2Icon}
						label={`${header.redo} (⌘⇧Z)`}
						onClick={redo}
					/>
				</>
			)}

			<div className="ml-auto flex items-center gap-1">
				<HelpDialog />
				<ThemeToggle />
				{image && (
					<>
						<Divider />
						<ExportActions />
						<ShareButton />
					</>
				)}
			</div>
		</header>
	);
}

function Divider() {
	return <span aria-hidden="true" className="h-5 w-px shrink-0 bg-line" />;
}

function TooltipIconButton({
	icon: Icon,
	label,
	onClick,
	disabled,
}: {
	icon: LucideIcon;
	label: string;
	onClick: () => void;
	disabled?: boolean;
}) {
	return (
		<Tooltip>
			<TooltipTrigger
				render={
					<Button
						aria-label={label}
						disabled={disabled}
						onClick={onClick}
						size="icon"
						variant="ghost"
					/>
				}
			>
				<Icon strokeWidth={1.75} />
			</TooltipTrigger>
			<TooltipContent>{label}</TooltipContent>
		</Tooltip>
	);
}
