import { useEffect, useRef, useState } from "react";
import { toast } from "takibi-design-system";
import type { WorkProps } from "~/components/work-parts";
import { ApiError, call, errorText, type TextFile } from "~/lib/api";
import { keptDraft, useUnsaved } from "~/lib/draft";
import { useCopy } from "~/lib/locale";
import { noteOf, withNote } from "../../workers/talks/storyboard";

interface Draft {
	text: string;
	/** 書き始めたときの文 */
	from: string;
}
/** 状態（scene/step）→ 保存していない文 */
type Drafts = Record<string, Draft>;

/**
 * 絵コンテの「話すこと」の書きかけと保存。欄はスライドを送ると消えるので、保存できるまで
 * 作品の画面が持つ。絵コンテのほかの所は AI も書き換えるため、いまの中身を読んでから、
 * その状態の分だけを入れる
 */
export function useNotes({ work, reload }: WorkProps) {
	const copy = useCopy();
	const draftId = `${work.id}:notes`;
	const [drafts, setDrafts] = useState<Drafts>(() => keptDraft(draftId) ?? {});
	const [conflict, setConflict] = useState<string | null>(null);
	const [saving, setSaving] = useState(false);
	useUnsaved(draftId, Object.keys(drafts).length > 0 ? drafts : null);

	const latest = useRef(drafts);
	const put = (state: string, draft: Draft | null) => {
		const { [state]: _, ...rest } = latest.current;
		latest.current = draft ? { ...rest, [state]: draft } : rest;
		setDrafts(latest.current);
	};

	async function write(state: string, force: boolean) {
		const draft = latest.current[state];
		if (!draft) return;
		const text = draft.text.trim();
		const path = `/api/works/${work.id}/file?path=storyboard.md`;
		for (let left = 3; ; left--) {
			const file = await call<TextFile>("GET", path);
			const now = noteOf(file.body, state);
			if (now === text) break;
			if (!force && now !== null && now !== draft.from) {
				return setConflict(state);
			}
			const body = withNote(file.body, state, text);
			if (body === null) throw new Error(`${state} is gone`);
			try {
				await call("PUT", `${path}&base=${file.updatedAt}`, body);
				break;
			} catch (err) {
				const isBehind = err instanceof ApiError && err.status === 409;
				if (!isBehind || left === 0) throw err;
			}
		}
		await reload();
		// 保存している間に打った分は、次の変更として残す
		const typed = latest.current[state]?.text;
		const isDone = typed === undefined || typed === draft.text;
		put(state, isDone ? null : { text: typed, from: text });
	}

	// 続けて直されたら、順に保存する
	const queue = useRef(Promise.resolve());
	const save = (state: string, force = false) => {
		queue.current = queue.current.then(async () => {
			setSaving(true);
			try {
				await write(state, force);
			} catch (err) {
				toast.add({ title: errorText(copy, err), type: "danger" });
			} finally {
				setSaving(false);
			}
		});
	};
	// biome-ignore lint/correctness/useExhaustiveDependencies: ログインが切れて保存できなかった文を、戻ったときに 1 回だけ保存する
	useEffect(() => {
		for (const state of Object.keys(drafts)) save(state);
	}, []);

	return {
		textOf: (state: string, note: string) => drafts[state]?.text ?? note,
		change: (state: string, text: string, note: string) =>
			put(state, { text, from: latest.current[state]?.from ?? note }),
		save,
		/** ほかで書き換えられていたときに、どちらを残すかを選ぶ窓に渡す */
		conflict: {
			conflict: conflict !== null,
			saving,
			overwrite: async () => {
				if (conflict !== null) save(conflict, true);
				setConflict(null);
			},
			discard: () => {
				if (conflict !== null) put(conflict, null);
				setConflict(null);
				reload();
			},
		},
	};
}
export type Notes = ReturnType<typeof useNotes>;
