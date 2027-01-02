// 記事とスライドの画面で同じ、題、画像の追加、削除。

import { fill } from "app-kit/copy";
import { Trash2 } from "lucide-react";
import {
	type ChangeEvent,
	type FocusEvent,
	type KeyboardEvent,
	useEffect,
	useState,
} from "react";
import { useNavigate } from "react-router";
import {
	AlertDialog,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
	Button,
	MenuItem,
	toast,
} from "takibi-design-system";
import {
	ApiError,
	call,
	errorText,
	refresh,
	THEMES,
	WORKS,
	type WorkDetail,
} from "~/lib/api";
import { keptDraft, useUnsaved } from "~/lib/draft";
import { useCopy } from "~/lib/locale";

export interface WorkProps {
	work: WorkDetail;
	reload: () => Promise<void>;
}

interface TitleFieldProps extends WorkProps {
	/** 上の帯に入れる、1 行の欄 */
	compact?: boolean;
}

/** 題。その場で書き換え、欄を離れると保存する */
export function TitleField({ work, reload, compact }: TitleFieldProps) {
	const copy = useCopy();
	const draftId = `${work.id}:title`;
	const [draft, setDraft] = useState(() => keptDraft<string>(draftId));
	const title = draft ?? work.title;
	useUnsaved(draftId, draft);
	useEffect(() => {
		document.title = `${work.title} | ${copy.site.name}`;
	}, [work.title, copy]);

	async function save() {
		const next = title.trim();
		if (!next || next === work.title) return setDraft(null);
		try {
			await call("PATCH", `/api/works/${work.id}`, { title: next });
			await reload();
			// 保存している間に打った分は残す
			setDraft((now) => (now === draft ? null : now));
		} catch (err) {
			toast.add({ title: errorText(copy, err), type: "danger" });
		}
	}
	// biome-ignore lint/correctness/useExhaustiveDependencies: ログインが切れて保存できなかった題を、戻ったときに 1 回だけ保存する
	useEffect(() => {
		if (draft !== null) save();
	}, []);
	const field = {
		"aria-label": copy.article.title,
		maxLength: 200,
		onBlur: save,
		onChange: (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
			setDraft(e.target.value.replace(/\n/g, "")),
		onFocus: (e: FocusEvent<HTMLInputElement | HTMLTextAreaElement>) =>
			title === copy.works.untitled && e.target.select(),
		onKeyDown: (e: KeyboardEvent<HTMLElement>) => {
			if (e.key === "Enter" && !e.nativeEvent.isComposing) {
				e.preventDefault();
				e.currentTarget.blur();
			}
		},
		value: title,
	};
	return compact ? (
		<h1>
			<input
				{...field}
				className="field-sizing-content h-9 min-w-16 max-w-full truncate rounded-md bg-transparent px-2 font-semibold text-base text-fg-strong outline-none hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-focus"
			/>
		</h1>
	) : (
		<h1>
			<textarea
				{...field}
				className="field-sizing-content w-full resize-none rounded-md bg-transparent font-semibold text-2xl text-fg-strong leading-snug outline-none focus-visible:outline-2 focus-visible:outline-focus focus-visible:outline-offset-4"
				rows={1}
			/>
		</h1>
	);
}

/** 同じ名前の画像があれば番号を付け、上書きしない */
function freePath(name: string, taken: Record<string, string>) {
	const dot = name.lastIndexOf(".");
	const stem =
		name
			.slice(0, dot)
			.normalize("NFKC")
			.replace(/[^\p{L}\p{N}_-]+/gu, "-")
			.replace(/^-+|-+$/g, "") || "image";
	const extension = name.slice(dot).toLowerCase();
	for (let n = 1; ; n++) {
		const path = `assets/${stem}${n > 1 ? `-${n}` : ""}${extension}`;
		if (!taken[path]) return path;
	}
}

/** 画像を作品に置き、置けたもののパスを返す */
export function useAddImages({ work, reload }: WorkProps) {
	const copy = useCopy();
	return async (files: File[]) => {
		const taken = { ...work.assets };
		const added: string[] = [];
		for (const file of files) {
			const path = freePath(file.name, taken);
			try {
				const { url } = await call<{ url: string }>(
					"POST",
					`/api/works/${work.id}/assets?path=${encodeURIComponent(path)}`,
					file,
				);
				taken[path] = url;
				added.push(path);
			} catch (err) {
				const { errors } = copy;
				const status = err instanceof ApiError ? err.status : 0;
				toast.add({
					title:
						status === 413
							? errors.tooLarge
							: status === 400
								? errors.notImage
								: errorText(copy, err),
					description: file.name,
					type: "danger",
				});
			}
		}
		if (added.length > 0) await reload();
		return added;
	};
}

/** ファイルを選ぶ窓を開く */
export function pickImages(onFiles: (files: File[]) => void) {
	const input = document.createElement("input");
	input.type = "file";
	input.multiple = true;
	input.accept = "image/*,video/mp4";
	input.onchange = () => onFiles([...(input.files ?? [])]);
	input.click();
}

/** その作品が並んでいる一覧 */
export const listOf = ({ kind }: WorkDetail) =>
	({ talk: "/", article: "/articles", theme: "/themes" })[kind];

/** メニューの「削除」。押すと確かめる窓を開く */
export const RemoveItem = ({ onClick }: { onClick: () => void }) => (
	<MenuItem onClick={onClick} variant="danger">
		<Trash2 aria-hidden />
		{useCopy().remove.action}
	</MenuItem>
);

interface ConfirmProps {
	open: boolean;
	onClose: () => void;
	title: string;
	lead: string;
	action: string;
	run: () => Promise<void>;
}

export function Confirm(props: ConfirmProps) {
	const copy = useCopy();
	const [busy, setBusy] = useState(false);
	async function confirm() {
		setBusy(true);
		try {
			await props.run();
			props.onClose();
		} catch (err) {
			toast.add({ title: errorText(copy, err), type: "danger" });
		} finally {
			setBusy(false);
		}
	}
	return (
		<AlertDialog onOpenChange={props.onClose} open={props.open}>
			<AlertDialogContent>
				<AlertDialogHeader>
					<AlertDialogTitle>{props.title}</AlertDialogTitle>
					<AlertDialogDescription>{props.lead}</AlertDialogDescription>
				</AlertDialogHeader>
				<AlertDialogFooter>
					<Button onClick={props.onClose} variant="secondary">
						{copy.common.cancel}
					</Button>
					<Button disabled={busy} onClick={confirm} variant="danger">
						{props.action}
					</Button>
				</AlertDialogFooter>
			</AlertDialogContent>
		</AlertDialog>
	);
}

export function RemoveDialog({
	work,
	open,
	onClose,
}: {
	work: WorkDetail;
	open: boolean;
	onClose: () => void;
}) {
	const { remove, themes } = useCopy();
	const navigate = useNavigate();
	return (
		<Confirm
			action={remove.action}
			lead={remove.lead}
			onClose={onClose}
			open={open}
			run={async () => {
				try {
					await call("DELETE", `/api/works/${work.id}`);
				} catch (err) {
					if (!(err instanceof ApiError) || err.code !== "in_use") throw err;
					onClose();
					toast.add({
						title: themes.inUse,
						description: err.detail,
						type: "danger",
					});
					return;
				}
				await refresh(work.theme ? THEMES : WORKS);
				navigate(listOf(work), { replace: true });
			}}
			title={fill(remove.title, { title: work.title })}
		/>
	);
}
