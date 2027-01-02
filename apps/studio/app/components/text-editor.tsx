// 文章の入力欄と、保存、書き換えがぶつかったときの確認。

import type { ClipboardEvent, DragEvent, Ref } from "react";
import {
	AlertDialog,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
	Button,
	Textarea,
	toast,
} from "takibi-design-system";
import { errorText } from "~/lib/api";
import type { useDraft } from "~/lib/draft";
import { useCopy } from "~/lib/locale";

type Draft = ReturnType<typeof useDraft>;

/** 保存して、結果を知らせる */
export function useSave(draft: Draft) {
	const copy = useCopy();
	const run = async (save: () => Promise<boolean>) => {
		try {
			if (await save()) toast.add({ title: copy.article.saved });
		} catch (err) {
			toast.add({ title: errorText(copy, err), type: "danger" });
		}
	};
	return {
		save: () => run(() => draft.save()),
		overwrite: () => run(draft.overwrite),
	};
}

export function SaveButton({ draft }: { draft: Draft }) {
	const { save, overwrite } = useSave(draft);
	return (
		<>
			<Button disabled={!draft.dirty || draft.saving} onClick={save}>
				{useCopy().article.save}
			</Button>
			<ConflictDialog draft={{ ...draft, overwrite }} />
		</>
	);
}

interface TextEditorProps {
	draft: Draft;
	label: string;
	ref?: Ref<HTMLTextAreaElement>;
	/** 貼り付けたり、落としたりしたファイルを受け取る */
	onFiles?: (files: File[]) => void;
}

export function TextEditor({ draft, label, ref, onFiles }: TextEditorProps) {
	const { save } = useSave(draft);
	const take = (e: ClipboardEvent | DragEvent, data: DataTransfer | null) => {
		const files = [...(data?.files ?? [])];
		if (!onFiles || files.length === 0) return;
		e.preventDefault();
		onFiles(files);
	};
	return (
		<Textarea
			aria-label={label}
			className="min-h-[60dvh] resize-none px-4 py-3 text-base leading-[1.9]"
			onChange={(e) => draft.setBody(e.target.value)}
			onDrop={(e) => take(e, e.dataTransfer)}
			onKeyDown={(e) => {
				if ((e.metaKey || e.ctrlKey) && e.key === "s") {
					e.preventDefault();
					if (draft.dirty) save();
				}
			}}
			onPaste={(e) => take(e, e.clipboardData)}
			ref={ref}
			value={draft.body}
		/>
	);
}

/** ほかで書き換えられていたときに、どちらを残すかを選ぶ */
export function ConflictDialog({
	draft,
}: {
	draft: Pick<Draft, "conflict" | "saving" | "discard"> & {
		overwrite: () => Promise<unknown>;
	};
}) {
	const { article } = useCopy();
	return (
		<AlertDialog open={draft.conflict}>
			<AlertDialogContent>
				<AlertDialogHeader>
					<AlertDialogTitle>{article.conflict}</AlertDialogTitle>
					<AlertDialogDescription>
						{article.conflictLead}
					</AlertDialogDescription>
				</AlertDialogHeader>
				<AlertDialogFooter>
					<Button onClick={draft.discard} variant="secondary">
						{article.keepTheirs}
					</Button>
					<Button disabled={draft.saving} onClick={draft.overwrite}>
						{article.keepMine}
					</Button>
				</AlertDialogFooter>
			</AlertDialogContent>
		</AlertDialog>
	);
}
