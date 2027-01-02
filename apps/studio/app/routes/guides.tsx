// 書き方の手引き。AI が書く前に読む、文体や避けたいことを、本人が見て直す。

import { useState } from "react";
import { ToggleGroup, ToggleGroupItem } from "takibi-design-system";
import { Message } from "~/components/message";
import { SaveButton, TextEditor } from "~/components/text-editor";
import { errorText, type TextFile, useResource } from "~/lib/api";
import { keptDraft, useDraft } from "~/lib/draft";
import { useCopy } from "~/lib/locale";
import { pageMeta } from "~/lib/page-meta";

export const meta = () => pageMeta((copy) => copy.guides.page);

/** まだ 1 つもないときに、書き始めるファイル */
const FIRST: TextFile = { path: "voice.md", body: "", updatedAt: 0 };

export default function Guides() {
	const copy = useCopy();
	const { data, error, reload } = useResource<{
		id: string;
		files: TextFile[];
	}>("/api/guides");
	if (!data) {
		return error ? (
			<Message title={errorText(copy, error)} retry={reload} />
		) : null;
	}
	return <Editor files={data.files} id={data.id} reload={reload} />;
}

function Editor({
	id,
	files,
	reload,
}: {
	id: string;
	files: TextFile[];
	reload: () => Promise<void>;
}) {
	const { guides } = useCopy();
	const [path, setPath] = useState(() => keptDraft(id)?.path);
	const file = files.find((f) => f.path === path) ?? files[0] ?? FIRST;
	const draft = useDraft(id, file, reload);
	return (
		<div className="flex flex-col gap-4">
			<div className="flex items-start justify-between gap-4">
				<div className="flex flex-col gap-1">
					<h1 className="font-semibold text-2xl text-fg-strong">
						{guides.page}
					</h1>
					<p className="text-fg-muted text-sm">{guides.lead}</p>
				</div>
				<SaveButton draft={draft} />
			</div>
			{files.length > 1 && (
				<ToggleGroup
					aria-label={guides.file}
					className="flex-wrap"
					// 書きかけのまま移ると、変更が消える
					disabled={draft.dirty}
					onValueChange={(value) => value[0] && setPath(value[0] as string)}
					value={[file.path]}
				>
					{files.map((f) => (
						<ToggleGroupItem key={f.path} value={f.path}>
							{f.path.replace(/\.md$/, "")}
						</ToggleGroupItem>
					))}
				</ToggleGroup>
			)}
			<TextEditor draft={draft} label={file.path} />
		</div>
	);
}
