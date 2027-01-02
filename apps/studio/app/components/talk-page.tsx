import {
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
	Menu,
	MenuContent,
	MenuItem,
	MenuTrigger,
} from "takibi-design-system";
import { SharedLink, useSharing } from "~/components/share";
import {
	openPresenter,
	TalkPreview,
	useTalkPreview,
} from "~/components/talk-preview";
import { ThemePicker } from "~/components/theme-picker";
import {
	pickImages,
	RemoveDialog,
	RemoveItem,
	TitleField,
	useAddImages,
	type WorkProps,
} from "~/components/work-parts";
import { useCopy } from "~/lib/locale";
import { useViewing } from "~/lib/viewing";

export function TalkPage({ work, reload }: WorkProps) {
	const { talk: text, article } = useCopy();
	const talk = work.talk as NonNullable<typeof work.talk>;
	const { shared } = talk;
	const preview = useTalkPreview(talk, work.updatedAt);
	const { info } = preview;
	useViewing(work.id, preview.state);
	const [removing, setRemoving] = useState(false);
	const { busy, setShared } = useSharing({ work, reload }, info);
	const addImages = useAddImages({ work, reload });

	return (
		<article className="flex flex-col gap-5">
			<TitleField reload={reload} work={work} />
			<TalkPreview preview={preview} title={work.title} />
			<div className="flex flex-wrap items-center gap-2">
				<a
					className={buttonVariants({ variant: "secondary" })}
					href={talk.playUrl}
					rel="noreferrer"
					target="_blank"
				>
					<Play aria-hidden />
					{text.play}
				</a>
				<ThemePicker reload={reload} work={work} />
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
								onClick={() => openPresenter(talk.playUrl, preview.state)}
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
