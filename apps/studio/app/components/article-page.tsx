import { fill } from "app-kit/copy";
import { Download, Ellipsis, ExternalLink, ImagePlus } from "lucide-react";
import { type FormEvent, useRef, useState } from "react";
import {
	Button,
	buttonVariants,
	Dialog,
	DialogContent,
	DialogFooter,
	DialogHeader,
	DialogTitle,
	Field,
	FieldError,
	FieldLabel,
	Input,
	Menu,
	MenuContent,
	MenuItem,
	MenuTrigger,
	ToggleGroup,
	ToggleGroupItem,
} from "takibi-design-system";
import { Markdown } from "~/components/markdown";
import { SaveButton, TextEditor } from "~/components/text-editor";
import { WorkBar } from "~/components/work-bar";
import {
	pickImages,
	RemoveDialog,
	RemoveItem,
	TitleField,
	useAddImages,
	type WorkProps,
} from "~/components/work-parts";
import { ApiError, call, errorText, type TextFile } from "~/lib/api";
import { copyText } from "~/lib/clipboard";
import { useDraft } from "~/lib/draft";
import { useCopy } from "~/lib/locale";
import { toNotePaste } from "~/lib/note-paste";
import { useViewing } from "~/lib/viewing";

type Mode = "edit" | "preview";

export function ArticlePage({ work, reload }: WorkProps) {
	const copy = useCopy();
	const { article: text } = copy;
	useViewing(work.id, null);
	const draft = useDraft(work.id, work.article as TextFile, reload);
	// 公開した記事は読むほうが多い。書きかけは、続きを書く
	const [mode, setMode] = useState<Mode>(
		work.url && !draft.dirty ? "preview" : "edit",
	);
	const [dialog, setDialog] = useState<"import" | "remove" | null>(null);
	const editor = useRef<HTMLTextAreaElement>(null);
	const addImages = useAddImages({ work, reload });
	const cover = work.cover && work.assets[work.cover];

	/** 画像を置き、カーソルのあるところに入れる */
	async function insertImages(files: File[]) {
		const at = editor.current?.selectionStart ?? draft.body.length;
		const paths = await addImages(files);
		if (paths.length === 0) return;
		// 待っている間に打った分を消さないように、いまの欄から読む
		const now = editor.current?.value ?? draft.body;
		const lines = paths.map((path) => `![](${path})`).join("\n\n");
		draft.setBody(
			`${now.slice(0, at).trimEnd()}\n\n${lines}\n\n${now.slice(at).trimStart()}`.trimStart(),
		);
		setMode("edit");
	}

	function copyForNote() {
		const { text: paste, images } = toNotePaste(copy, draft.body);
		copyText(
			copy,
			paste,
			images > 0 ? fill(text.imagesLeft, { count: images }) : undefined,
		);
	}

	return (
		<>
			<WorkBar
				back={{ to: "/articles", label: copy.works.articles }}
				title={
					<ToggleGroup
						aria-label={text.view}
						onValueChange={(value) => value[0] && setMode(value[0] as Mode)}
						value={[mode]}
						variant="segmented"
					>
						<ToggleGroupItem value="edit">{text.edit}</ToggleGroupItem>
						<ToggleGroupItem value="preview">{text.preview}</ToggleGroupItem>
					</ToggleGroup>
				}
			>
				{mode === "edit" || draft.dirty ? (
					<SaveButton draft={draft} />
				) : work.url ? (
					<a
						className={buttonVariants({ variant: "secondary" })}
						href={work.url}
						rel="noreferrer"
						target="_blank"
					>
						{text.openNote}
						<ExternalLink aria-hidden />
					</a>
				) : (
					<Button
						disabled={!draft.body.trim()}
						onClick={copyForNote}
						variant="secondary"
					>
						{text.copyForNote}
					</Button>
				)}
				<Menu>
					<MenuTrigger
						aria-label={text.more}
						className={buttonVariants({ variant: "ghost", size: "icon" })}
					>
						<Ellipsis aria-hidden />
					</MenuTrigger>
					<MenuContent align="end">
						<MenuItem onClick={() => pickImages(insertImages)}>
							<ImagePlus aria-hidden />
							{text.addImage}
						</MenuItem>
						<MenuItem onClick={() => setDialog("import")}>
							<Download aria-hidden />
							{text.importNote}
						</MenuItem>
						<RemoveItem onClick={() => setDialog("remove")} />
					</MenuContent>
				</Menu>
			</WorkBar>
			<main className="mx-auto flex max-w-4xl flex-col gap-5 px-4 pt-6 pb-16 md:px-6">
				<TitleField reload={reload} work={work} />
				{mode === "edit" ? (
					<TextEditor
						draft={draft}
						label={text.body}
						onFiles={insertImages}
						ref={editor}
					/>
				) : (
					<div className="flex flex-col gap-8">
						{cover && <img alt="" className="w-full rounded-lg" src={cover} />}
						<Markdown assets={work.assets} text={draft.body} />
					</div>
				)}
			</main>
			<ImportDialog
				onClose={() => setDialog(null)}
				onDone={async () => {
					draft.discard();
					await reload();
					setMode("preview");
				}}
				open={dialog === "import"}
				work={work}
			/>
			<RemoveDialog
				onClose={() => setDialog(null)}
				open={dialog === "remove"}
				work={work}
			/>
		</>
	);
}

interface ImportDialogProps {
	work: WorkProps["work"];
	open: boolean;
	onClose: () => void;
	onDone: () => Promise<void>;
}

/** note に公開したあと、公開した中身をこの記事に取り込む */
function ImportDialog({ work, open, onClose, onDone }: ImportDialogProps) {
	const copy = useCopy();
	const { article: text, common, errors } = copy;
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);

	async function submit(e: FormEvent<HTMLFormElement>) {
		e.preventDefault();
		const url = new FormData(e.currentTarget).get("url");
		setBusy(true);
		setError(null);
		try {
			await call("POST", `/api/works/${work.id}/note`, { url });
			await onDone();
			onClose();
		} catch (err) {
			const wrongUrl =
				err instanceof ApiError && (err.status === 400 || err.status === 404);
			setError(wrongUrl ? errors.notNote : errorText(copy, err));
		} finally {
			setBusy(false);
		}
	}
	return (
		<Dialog onOpenChange={onClose} open={open}>
			<DialogContent showClose={false}>
				<form className="flex flex-col gap-4" onSubmit={submit}>
					<DialogHeader>
						<DialogTitle>{text.importNote}</DialogTitle>
					</DialogHeader>
					<Field invalid={error !== null}>
						<FieldLabel>{text.noteUrl}</FieldLabel>
						<Input
							defaultValue={work.url ?? ""}
							name="url"
							required
							type="url"
						/>
						<FieldError match={error !== null}>{error}</FieldError>
					</Field>
					<DialogFooter>
						<Button onClick={onClose} variant="secondary">
							{common.cancel}
						</Button>
						<Button status={busy ? "loading" : "idle"} type="submit">
							{text.importAction}
						</Button>
					</DialogFooter>
				</form>
			</DialogContent>
		</Dialog>
	);
}
