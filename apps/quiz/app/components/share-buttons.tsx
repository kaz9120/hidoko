import { useDone } from "app-kit";
import { CheckIcon, DownloadIcon, LinkIcon, Share2Icon } from "lucide-react";
import type { ReactNode } from "react";
import {
	Button,
	Tooltip,
	TooltipContent,
	TooltipTrigger,
	toast,
} from "takibi-design-system";
import { useCopy } from "~/lib/locale";
import { SITE_URL } from "~/lib/site";
import { useHydrated } from "~/lib/store";

export interface ShareContent {
	text: string;
	/** 先頭が / のパス */
	path: string;
	image?: File;
}

/**
 * スマートフォンでは、端末の共有メニューだけを出す。投稿もコピーも画像の保存もそこからできる。
 * パソコンの共有メニューは選べる先が少ないので、X、リンクのコピー、画像の保存を並べる。
 */
export function ShareButtons({ text, path, image }: ShareContent) {
	const { share: label } = useCopy();
	const hydrated = useHydrated();
	const [copied, markCopied] = useDone();
	const url = new URL(path, SITE_URL).href;
	const canShare =
		hydrated &&
		typeof navigator.share === "function" &&
		matchMedia("(pointer: coarse)").matches;

	const share = async () => {
		const withUrl = { text: `${text}\n${url}` };
		const withImage = { ...withUrl, files: image ? [image] : [] };
		try {
			await navigator.share(
				image && navigator.canShare?.(withImage) ? withImage : withUrl,
			);
		} catch (err) {
			// 共有メニューを閉じただけのときは、何も出さない
			if (err instanceof DOMException && err.name === "AbortError") return;
			toast.add({ title: label.failed });
		}
	};

	const copy = async () => {
		try {
			await navigator.clipboard.writeText(url);
			markCopied();
		} catch {
			toast.add({ title: label.copyFailed });
		}
	};

	const post = () => {
		const intent = new URL("https://x.com/intent/tweet");
		intent.searchParams.set("text", text);
		intent.searchParams.set("url", url);
		window.open(intent, "_blank", "noopener,noreferrer");
	};

	const save = () => {
		if (!image) return;
		const href = URL.createObjectURL(image);
		const a = document.createElement("a");
		a.href = href;
		a.download = image.name;
		a.click();
		setTimeout(() => URL.revokeObjectURL(href), 1000);
	};

	if (canShare) {
		return (
			<Button onClick={share} size="lg" variant="secondary">
				<Share2Icon />
				{label.share}
			</Button>
		);
	}
	return (
		<div className="flex flex-wrap gap-2">
			<IconButton label={label.post} onClick={post}>
				<XLogoIcon />
			</IconButton>
			<IconButton label={label.copy} onClick={copy}>
				{copied ? <CheckIcon className="text-success" /> : <LinkIcon />}
			</IconButton>
			{image && (
				<IconButton label={label.saveImage} onClick={save}>
					<DownloadIcon />
				</IconButton>
			)}
			<span className="sr-only" role="status">
				{copied && label.copied}
			</span>
		</div>
	);
}

function IconButton({
	label,
	onClick,
	children,
}: {
	label: string;
	onClick: () => void;
	children: ReactNode;
}) {
	return (
		<Tooltip>
			<TooltipTrigger
				render={
					<Button
						aria-label={label}
						onClick={onClick}
						size="icon"
						variant="secondary"
					/>
				}
			>
				{children}
			</TooltipTrigger>
			<TooltipContent>{label}</TooltipContent>
		</Tooltip>
	);
}

// X のロゴは lucide にないので、SVG を直に書く
function XLogoIcon() {
	return (
		<svg
			aria-hidden="true"
			className="size-3.5"
			fill="currentColor"
			viewBox="0 0 24 24"
		>
			<path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231 5.45-6.231Zm-1.161 17.52h1.833L7.084 4.126H5.117l11.966 15.644Z" />
		</svg>
	);
}
