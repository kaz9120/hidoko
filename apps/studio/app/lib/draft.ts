import { useEffect, useRef, useState } from "react";
import { ApiError, call, type TextFile } from "~/lib/api";

interface Draft {
	path: string;
	body: string;
	/** 書き始めたときの、サーバーの中身の日時 */
	base: number;
}

const keyOf = (id: string) => `hidoko-hokuchi:draft:${id}`;
/** 開いている書きかけ */
const unsaved = new Map<string, unknown>();
let leaving = false;

const forget = (id: string) => sessionStorage.removeItem(keyOf(id));
const keep = (id: string, draft: unknown) =>
	sessionStorage.setItem(keyOf(id), JSON.stringify(draft));

/** ログアウトするときに、残した書きかけを消す */
export function forgetDrafts(): void {
	for (const key of Object.keys(sessionStorage)) {
		if (key.startsWith(keyOf(""))) sessionStorage.removeItem(key);
	}
}

/** 書きかけを残して、ログインの画面へ移る。このタブの中だけに置き、戻ってきたら消す */
export function leaveToLogin(url: string): void {
	for (const [id, draft] of unsaved) keep(id, draft);
	leaving = true;
	window.location.assign(url);
}

/** 残しておいた書きかけ */
export function keptDraft<T = Draft>(id: string): T | null {
	const json = sessionStorage.getItem(keyOf(id));
	return json && JSON.parse(json);
}

/** 保存していない変更（なければ null）を、ログインの間も残し、ページを閉じる前に確かめる */
export function useUnsaved(id: string, draft: unknown): void {
	useEffect(() => {
		// 残した写しは、読んだあとに変わった文章より古い
		forget(id);
		leaving = false;
		if (draft === null) return;
		unsaved.set(id, draft);
		const warn = (e: BeforeUnloadEvent) => {
			if (!leaving) e.preventDefault();
		};
		// ログインせずに「戻る」で帰ってくると、ページが元のまま現れる
		const back = () => {
			forget(id);
			leaving = false;
		};
		window.addEventListener("beforeunload", warn);
		window.addEventListener("pageshow", back);
		return () => {
			unsaved.delete(id);
			window.removeEventListener("beforeunload", warn);
			window.removeEventListener("pageshow", back);
		};
	}, [id, draft]);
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
	const [draft, setDraft] = useState(() => keptDraft(workId));
	const [saving, setSaving] = useState(false);
	const [conflict, setConflict] = useState(false);
	const current = draft?.path === file.path ? draft : null;
	const body = current?.body ?? file.body;
	const dirty = current !== null && current.body !== file.body;

	useUnsaved(workId, dirty ? current : null);
	// 保存しないままほかの画面へ移っても、戻ってきたら続きから書ける
	const left = useRef(current);
	left.current = dirty ? current : null;
	useEffect(
		() => () => {
			if (left.current) keep(workId, left.current);
		},
		[workId],
	);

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
