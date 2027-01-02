// スライドに付く文章。話す中身の案や、話した記録など。読むのが主で、直すときだけ欄にする。

import { Eye, Pencil } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "takibi-design-system";
import { Markdown } from "~/components/markdown";
import { SaveButton, TextEditor } from "~/components/text-editor";
import { type TextFile, useResource, type WorkDetail } from "~/lib/api";
import { useDraft } from "~/lib/draft";
import { useCopy } from "~/lib/locale";

interface DocProps {
	work: WorkDetail;
	path: string;
	/** 書きかけの間は、ほかの文章に移らせない */
	onDirty: (dirty: boolean) => void;
}

export function Doc(props: DocProps) {
	const { work, path } = props;
	const { data, reload } = useResource<TextFile>(
		`/api/works/${work.id}/file?path=${encodeURIComponent(path)}`,
	);
	return data ? <Editor {...props} file={data} reload={reload} /> : null;
}

function Editor({
	work,
	file,
	reload,
	onDirty,
}: DocProps & { file: TextFile; reload: () => Promise<void> }) {
	const { article } = useCopy();
	const draft = useDraft(work.id, file, reload);
	const [editing, setEditing] = useState(draft.dirty);
	const { dirty } = draft;
	useEffect(() => {
		onDirty(dirty);
		return () => onDirty(false);
	}, [dirty, onDirty]);
	return (
		<div className="flex flex-col gap-4">
			<div className="flex justify-end gap-2">
				{(editing || dirty) && <SaveButton draft={draft} />}
				<Button
					aria-label={editing ? article.preview : article.edit}
					onClick={() => setEditing(!editing)}
					size="icon"
					variant="ghost"
				>
					{editing ? <Eye aria-hidden /> : <Pencil aria-hidden />}
				</Button>
			</div>
			{editing ? (
				<TextEditor draft={draft} label={file.path} />
			) : (
				<Markdown assets={work.assets} text={draft.body} />
			)}
		</div>
	);
}
