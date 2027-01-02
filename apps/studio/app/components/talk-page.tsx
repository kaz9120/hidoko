import { useDone } from "app-kit";
import {
	ArrowUpRight,
	Check,
	Copy,
	Ellipsis,
	ImagePlus,
	Link2Off,
	Play,
	Presentation,
	Share2,
} from "lucide-react";
import { useState } from "react";
import {
	Button,
	buttonVariants,
	InteractiveList,
	InteractiveListItem,
	ListItemButton,
	ListItemText,
	Menu,
	MenuContent,
	MenuItem,
	MenuTrigger,
	toast,
} from "takibi-design-system";
import { TalkPreview, useTalkPreview } from "~/components/talk-preview";
import {
	pickImages,
	RemoveDialog,
	RemoveItem,
	TitleField,
	useAddImages,
	type WorkProps,
} from "~/components/work-parts";
import { call, errorText } from "~/lib/api";
import { useCopy } from "~/lib/locale";
import { useViewing } from "~/lib/viewing";

export function TalkPage({ work, reload }: WorkProps) {
	const copy = useCopy();
	const { talk: text, article } = copy;
	const talk = work.talk as NonNullable<typeof work.talk>;
	const { shared } = talk;
	const preview = useTalkPreview(talk.previewUrl, work.updatedAt);
	const { info } = preview;
	useViewing(work.id, preview.state);
	const [removing, setRemoving] = useState(false);
	const [busy, setBusy] = useState(false);
	const addImages = useAddImages({ work, reload });

	async function setShared(on: boolean) {
		if (!info && on) return;
		const path = `/api/works/${work.id}/share`;
		setBusy(true);
		try {
			if (on) {
				await call("POST", path, {
					title: info?.title,
					description: info?.description,
					date: info?.date,
				});
			} else await call("DELETE", path);
			await reload();
		} catch (err) {
			toast.add({ title: errorText(copy, err), type: "danger" });
		} finally {
			setBusy(false);
		}
	}

	return (
		<article className="flex flex-col gap-5">
			<TitleField reload={reload} work={work} />
			<TalkPreview preview={preview} title={work.title} />
			<div className="flex flex-wrap items-center gap-2">
				<a
					className={buttonVariants({ variant: "secondary" })}
					href={talk.previewUrl}
					rel="noreferrer"
					target="_blank"
				>
					<Play aria-hidden />
					{text.play}
				</a>
				<div className="ml-auto flex items-center gap-2">
					{!shared && (
						<Button
							disabled={!info}
							onClick={() => setShared(true)}
							status={busy ? "loading" : "idle"}
						>
							<Share2 aria-hidden />
							{text.share}
						</Button>
					)}
					<Menu>
						<MenuTrigger
							aria-label={article.more}
							className={buttonVariants({ variant: "ghost", size: "icon" })}
						>
							<Ellipsis aria-hidden />
						</MenuTrigger>
						<MenuContent align="end">
							<MenuItem
								onClick={() =>
									window.open(`${talk.previewUrl}?presenter`, "_blank")
								}
							>
								<Presentation aria-hidden />
								{text.presenter}
							</MenuItem>
							<MenuItem onClick={() => pickImages(addImages)}>
								<ImagePlus aria-hidden />
								{article.addImage}
							</MenuItem>
							{shared && (
								<MenuItem onClick={() => setShared(false)}>
									<Link2Off aria-hidden />
									{text.stopSharing}
								</MenuItem>
							)}
							<RemoveItem onClick={() => setRemoving(true)} />
						</MenuContent>
					</Menu>
				</div>
			</div>
			{shared && <SharedLink {...shared} />}
			<RemoveDialog
				onClose={() => setRemoving(false)}
				open={removing}
				work={work}
			/>
		</article>
	);
}

/** 共有した URL。行を押すとコピーする */
function SharedLink({ url, ready }: { url: string; ready: boolean }) {
	const { talk: text, common, errors } = useCopy();
	const [copied, markCopied] = useDone();
	const copy = async () => {
		try {
			await navigator.clipboard.writeText(url);
			markCopied();
		} catch {
			// 手で写せるように、URL を出す
			toast.add({ title: errors.copyFailed, description: url, type: "danger" });
		}
	};
	return (
		<div className="flex flex-col gap-2">
			<div className="flex items-center gap-2">
				<InteractiveList className="min-w-0 flex-1">
					<InteractiveListItem>
						<ListItemButton aria-label={common.copyLink} onClick={copy}>
							<ListItemText>
								<span className="block truncate">
									{url.replace(/^https?:\/\//, "")}
								</span>
							</ListItemText>
							{copied ? (
								<Check
									aria-hidden
									className="ml-auto size-4 shrink-0 text-success"
								/>
							) : (
								<Copy
									aria-hidden
									className="ml-auto size-4 shrink-0 text-fg-muted"
								/>
							)}
						</ListItemButton>
					</InteractiveListItem>
				</InteractiveList>
				<a
					aria-label={text.open}
					className={buttonVariants({ variant: "ghost", size: "icon" })}
					href={url}
					rel="noreferrer"
					target="_blank"
				>
					<ArrowUpRight aria-hidden />
				</a>
			</div>
			<span className="sr-only" role="status">
				{copied && common.copied}
			</span>
			{!ready && <p className="text-fg-muted text-sm">{text.preparing}</p>}
		</div>
	);
}
