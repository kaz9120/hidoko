import {
	Ellipsis,
	ImagePlus,
	Play,
	Presentation,
	SkipBack,
} from "lucide-react";
import { type MouseEvent, useRef, useState } from "react";
import {
	buttonVariants,
	Menu,
	MenuContent,
	MenuItem,
	MenuSeparator,
	MenuTrigger,
	ToggleGroup,
	ToggleGroupItem,
} from "takibi-design-system";
import { DeckView } from "~/components/deck";
import { Doc } from "~/components/doc";
import { NoteField } from "~/components/note-field";
import { useShell } from "~/components/search";
import { ShareButton } from "~/components/share";
import { openPresenter, SlideShow } from "~/components/slide-show";
import { Storyboard } from "~/components/storyboard";
import { ConflictDialog } from "~/components/text-editor";
import { ThemePicker } from "~/components/theme-picker";
import { Tip } from "~/components/tip";
import { WorkBar } from "~/components/work-bar";
import {
	pickImages,
	RemoveDialog,
	RemoveItem,
	TitleField,
	useAddImages,
	type WorkProps,
} from "~/components/work-parts";
import { useDeck } from "~/lib/deck";
import { keptDraft } from "~/lib/draft";
import { useCopy } from "~/lib/locale";
import { useNotes } from "~/lib/notes";
import { useViewing } from "~/lib/viewing";
import { noteOf } from "../../workers/talks/storyboard";

/** スライド、一覧、絵コンテのほかは、文章のパス */
type Tab = "slides" | "overview" | "storyboard" | (string & {});

export function TalkPage({ work, reload }: WorkProps) {
	const { talk: text, article, player, works } = useCopy();
	const talk = work.talk as NonNullable<typeof work.talk>;
	const { storyboard } = talk;
	const { openSearch } = useShell();
	// ログインの間に残した書きかけがあれば、その文章を開く
	const [tab, setTab] = useState<Tab>(
		() => keptDraft(work.id)?.path ?? "slides",
	);
	const [dirty, setDirty] = useState(false);
	/** 再生を始めた状態 */
	const [showing, setShowing] = useState<string | null>(null);
	const onSlides = tab === "slides" || tab === "overview";
	const playLink = useRef<HTMLAnchorElement>(null);
	const deck = useDeck({
		talk,
		version: work.updatedAt,
		active: onSlides && showing === null,
		onShortcut: (shortcut) => {
			if (shortcut === "overview") {
				setTab(tab === "overview" ? "slides" : "overview");
			} else if (shortcut === "close") {
				if (tab === "overview") setTab("slides");
			} else if (shortcut === "play") playLink.current?.click();
			else if (shortcut === "presenter") {
				openPresenter(talk.playUrl, deck.state);
			} else if (shortcut === "search") openSearch();
		},
	});
	const { page, info } = deck;
	/** 絵コンテで選んだ状態。スライドがまだない所も選べる */
	const [selected, setSelected] = useState<string | null>(null);
	useViewing(work.id, tab === "storyboard" ? selected : deck.state);
	const [removing, setRemoving] = useState(false);
	const notes = useNotes({ work, reload });
	const addImages = useAddImages({ work, reload });

	const docName = (path: string) => {
		const name = path.replace(/\.md$/, "");
		return name === "plot" || name === "materials" ? text[name] : name;
	};
	const open = (to: Tab) => {
		// スライドで見ていた所から、絵コンテを読み始められるようにする
		if (to === "storyboard") setSelected(deck.state);
		setTab(to);
	};
	const hasSteps = page !== null && page.last > page.first;
	// 見ているスライドの頭から始める
	const start = page && `${page.id}/${page.first}`;
	const play = (from: string | null) => (e: MouseEvent) => {
		const newTab = e.metaKey || e.ctrlKey || e.shiftKey;
		// iPhone のように画面いっぱいにできない端末では、別のタブで開く
		if (newTab || !document.fullscreenEnabled || !from) return;
		e.preventDefault();
		setShowing(from);
	};

	return (
		<>
			<WorkBar
				back={{ to: "/", label: works.talks }}
				title={<TitleField compact reload={reload} work={work} />}
				views={
					<ToggleGroup
						aria-label={article.view}
						// 書きかけのまま移ると、変更が消える
						disabled={dirty}
						onValueChange={(value) => value[0] && open(value[0] as Tab)}
						value={[tab]}
					>
						<ToggleGroupItem value="slides">{text.slides}</ToggleGroupItem>
						<ToggleGroupItem value="overview">
							{player.overview}
						</ToggleGroupItem>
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
				}
			>
				<Menu>
					<MenuTrigger
						aria-label={article.more}
						className={buttonVariants({ variant: "ghost", size: "icon" })}
					>
						<Ellipsis aria-hidden />
					</MenuTrigger>
					<MenuContent align="end">
						<MenuItem onClick={() => openPresenter(talk.playUrl, deck.state)}>
							<Presentation aria-hidden />
							{text.presenter}
						</MenuItem>
						<MenuItem
							onClick={() => {
								deck.press("first");
								playLink.current?.focus();
							}}
						>
							<SkipBack aria-hidden />
							{text.toStart}
						</MenuItem>
						<MenuSeparator />
						<MenuItem onClick={() => pickImages(addImages)}>
							<ImagePlus aria-hidden />
							{article.addImage}
						</MenuItem>
						<RemoveItem onClick={() => setRemoving(true)} />
					</MenuContent>
				</Menu>
				<ShareButton info={info} reload={reload} work={work} />
				<Tip keys="F" label={text.play}>
					<a
						className={buttonVariants({
							className: "max-sm:size-9 max-sm:px-0",
						})}
						href={talk.playUrl + (start ? `#/${encodeURI(start)}` : "")}
						onClick={play(start)}
						ref={playLink}
						rel="noreferrer"
						target="_blank"
					>
						<Play aria-hidden />
						<span className="max-sm:sr-only">{text.play}</span>
					</a>
				</Tip>
			</WorkBar>
			<main>
				<DeckView
					deck={deck}
					title={work.title}
					tools={<ThemePicker reload={reload} work={work} />}
					view={
						tab === "slides" ? "slide" : tab === "overview" ? "list" : "hidden"
					}
				>
					{storyboard && page && (
						<ol className="flex flex-col gap-1">
							{Array.from({ length: page.last - page.first + 1 }, (_, i) => {
								const step = page.first + i;
								const state = `${page.id}/${step}`;
								const note = noteOf(storyboard.body, state);
								return (
									note !== null && (
										<li
											aria-current={
												(hasSteps && step === page.step) || undefined
											}
											className="group flex items-start gap-3"
											key={state}
										>
											{hasSteps && (
												<button
													className="mt-1 h-8 w-6 shrink-0 rounded-sm text-fg-subtle text-sm tabular-nums outline-none hover:text-fg-strong focus-visible:outline-2 focus-visible:outline-focus group-aria-[current]:text-brand"
													onClick={() => deck.move(state)}
													type="button"
												>
													{step + 1}
												</button>
											)}
											<NoteField note={note} notes={notes} state={state} />
										</li>
									)
								);
							})}
						</ol>
					)}
				</DeckView>
				{!onSlides && (
					<div className="mx-auto max-w-4xl px-4 py-6 md:px-6">
						{tab === "storyboard" && storyboard ? (
							<Storyboard
								board={storyboard}
								current={selected}
								notes={notes}
								onOpen={(to) => {
									setSelected(to);
									if (!deck.has(to)) return;
									deck.move(to, { cut: true });
									setTab("slides");
								}}
								onSelect={setSelected}
							/>
						) : (
							<Doc key={tab} onDirty={setDirty} path={tab} work={work} />
						)}
					</div>
				)}
			</main>
			{showing !== null && (
				<SlideShow
					deck={deck}
					from={showing}
					onClose={() => setShowing(null)}
					talk={talk}
					title={work.title}
				/>
			)}
			<ConflictDialog draft={notes.conflict} />
			<RemoveDialog
				onClose={() => setRemoving(false)}
				open={removing}
				work={work}
			/>
		</>
	);
}
