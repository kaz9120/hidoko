import { useEffect, useState } from "react";
import { ApiError, call, type TextFile } from "~/lib/api";

interface Draft {
	path: string;
	body: string;
	/** 書き始めたときの、サーバーの中身の日時 */
	base: number;
}

/**
 * サーバーの文章の上に、まだ保存していない変更を重ねる。変えていない間は、AI が書き換えた
 * ものがそのまま出る。
 */
export function useDraft(
	workId: string,
	file: TextFile,
	reload: () => Promise<void>,
) {
	const [draft, setDraft] = useState<Draft | null>(null);
	const [saving, setSaving] = useState(false);
	const [conflict, setConflict] = useState(false);
	const current = draft?.path === file.path ? draft : null;
	const body = current?.body ?? file.body;
	const dirty = current !== null && current.body !== file.body;

	useEffect(() => {
		if (!dirty) return;
		const warn = (e: BeforeUnloadEvent) => e.preventDefault();
		window.addEventListener("beforeunload", warn);
		return () => window.removeEventListener("beforeunload", warn);
	}, [dirty]);

	// 元に戻したら変更はないものとして、AI の書き換えが出るようにする
	const setBody = (next: string) =>
		setDraft(
			next === file.body
				? null
				: {
						path: file.path,
						body: next,
						base: current?.base ?? file.updatedAt,
					},
		);

	/** 保存できたら true。ほかで書き換えられていたら conflict を立てる */
	async function save(base = current?.base ?? file.updatedAt) {
		if (saving) return false;
		setSaving(true);
		try {
			const query = new URLSearchParams({ path: file.path, base: `${base}` });
			const { updatedAt } = await call<{ updatedAt: number }>(
				"PUT",
				`/api/works/${workId}/file?${query}`,
				body,
			);
			await reload();
			setConflict(false);
			// 保存している間に打った分は、次の変更として残す
			setDraft((now) =>
				now && now.body !== body ? { ...now, base: updatedAt } : null,
			);
			return true;
		} catch (err) {
			if (!(err instanceof ApiError) || err.status !== 409) throw err;
			await reload();
			setConflict(true);
			return false;
		} finally {
			setSaving(false);
		}
	}

	return {
		body,
		dirty,
		saving,
		conflict,
		setBody,
		save,
		overwrite: () => save(file.updatedAt),
		discard: () => {
			setDraft(null);
			setConflict(false);
		},
	};
}
