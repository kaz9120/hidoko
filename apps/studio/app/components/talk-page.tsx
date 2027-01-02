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
	ToggleGroup,
	ToggleGroupItem,
} from "takibi-design-system";
import { Doc } from "~/components/doc";
import { NoteField } from "~/components/note-field";
import { SharedLink, useSharing } from "~/components/share";
import { Storyboard } from "~/components/storyboard";
import {
	openPresenter,
	TalkPreview,
	useTalkPreview,
} from "~/components/talk-preview";
import { ConflictDialog } from "~/components/text-editor";
import { ThemePicker } from "~/components/theme-picker";
import {
	pickImages,
	RemoveDialog,
	RemoveItem,
	TitleField,
	useAddImages,
	type WorkProps,
} from "~/components/work-parts";
import { keptDraft } from "~/lib/draft";
import { useCopy } from "~/lib/locale";
import { useNotes } from "~/lib/notes";
import { useViewing } from "~/lib/viewing";
import { noteOf } from "../../workers/talks/storyboard";

/** スライドと絵コンテのほかは、文章のパス */
type Tab = "slides" | "storyboard" | (string & {});

export function TalkPage({ work, reload }: WorkProps) {
	const { talk: text, article } = useCopy();
	const talk = work.talk as NonNullable<typeof work.talk>;
	const { shared } = talk;
	const preview = useTalkPreview(talk, work.updatedAt);
	const { info, goTo } = preview;
	const { storyboard } = talk;
	// ログインの間に残した書きかけがあれば、その文章を開く
	const [tab, setTab] = useState<Tab>(
		() => keptDraft(work.id)?.path ?? "slides",
	);
	const [dirty, setDirty] = useState(false);
	/** 絵コンテで選んだ状態。スライドがまだない所も選べる */
	const [selected, setSelected] = useState<string | null>(null);
	const state = tab === "storyboard" ? selected : preview.state;
	useViewing(work.id, state);
	const note =
		storyboard && preview.state ? noteOf(storyboard.body, preview.state) : null;
	const [removing, setRemoving] = useState(false);
	const { busy, setShared } = useSharing({ work, reload }, info);
	const notes = useNotes({ work, reload });
	const addImages = useAddImages({ work, reload });

	const docName = (path: string) => {
		const name = path.replace(/\.md$/, "");
		return name === "plot" || name === "materials" ? text[name] : name;
	};
	const hasSlide = (to: string) => {
		const [id, step] = to.split("/");
		const scene = info?.scenes.find((s) => s.id === id);
		return scene !== undefined && Number(step) < scene.steps;
	};
	const open = (to: Tab) => {
		// スライドで見ていた所から、絵コンテを読み始められるようにする
		if (to === "storyboard") setSelected(preview.state);
		setTab(to);
	};

	return (
		<article className="flex flex-col gap-5">
			<TitleField reload={reload} work={work} />
			{(storyboard || talk.docs.length > 0) && (
				<ToggleGroup
					aria-label={article.view}
					className="flex-wrap"
					// 書きかけのまま移ると、変更が消える
					disabled={dirty}
					onValueChange={(value) => value[0] && open(value[0] as Tab)}
					value={[tab]}
				>
					<ToggleGroupItem value="slides">{text.slides}</ToggleGroupItem>
					{storyboard && (
						<ToggleGroupItem value="storyboard">
							{text.storyboard}
						</ToggleGroupItem>
					)}
					{talk.docs.map((path) => (
						<ToggleGroupItem key={path} value={path}>
							{docName(path)}
						</ToggleGroupItem>
					))}
				</ToggleGroup>
			)}
			{tab === "storyboard" && storyboard ? (
				<Storyboard
					board={storyboard}
					current={selected}
					onOpen={(to) => {
						setSelected(to);
						if (!hasSlide(to)) return;
						goTo(to);
						setTab("slides");
					}}
					notes={notes}
					onSelect={setSelected}
				/>
			) : (
				tab !== "slides" && (
					<Doc key={tab} onDirty={setDirty} path={tab} work={work} />
				)
			)}
			{/* ほかを見ている間も動かしておき、戻ったときに待たせない */}
			<div className={tab === "slides" ? "" : "hidden"}>
				<TalkPreview preview={preview} title={work.title} />
			</div>
			<div
				className={
					tab === "slides" ? "flex flex-wrap items-center gap-2" : "hidden"
				}
			>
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
			{tab === "slides" && shared && <SharedLink {...shared} />}
			{tab === "slides" && preview.state && note !== null && (
				<NoteField
					key={preview.state}
					note={note}
					notes={notes}
					state={preview.state}
				/>
			)}
			<ConflictDialog draft={notes.conflict} />
			<RemoveDialog
				onClose={() => setRemoving(false)}
				open={removing}
				work={work}
			/>
		</article>
	);
}
