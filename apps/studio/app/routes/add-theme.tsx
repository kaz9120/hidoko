// リンクで渡されたテーマを、自分のものに足す前に確かめる画面。

import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { Button, buttonVariants, toast } from "takibi-design-system";
import { Message } from "~/components/message";
import { ThemeSheet } from "~/components/theme-sheet";
import {
	ApiError,
	call,
	errorText,
	refresh,
	type SharedTheme,
	THEMES,
	useResource,
} from "~/lib/api";
import { useCopy } from "~/lib/locale";
import { pageMeta } from "~/lib/page-meta";

export const meta = () => pageMeta((copy) => copy.themes.add);

export default function AddTheme() {
	const { id = "" } = useParams();
	const copy = useCopy();
	const { themes: text } = copy;
	const navigate = useNavigate();
	const path = `${THEMES}/${id}`;
	const { data, error, reload } = useResource<SharedTheme>(path);
	const [busy, setBusy] = useState(false);
	const gone = error instanceof ApiError && error.status === 404;

	async function add() {
		setBusy(true);
		try {
			const added = await call<{ id: string }>("POST", path);
			await refresh(THEMES);
			navigate(`/works/${added.id}`, { replace: true });
		} catch (err) {
			toast.add({ title: errorText(copy, err), type: "danger" });
			setBusy(false);
		}
	}

	if (!data || gone) {
		return error ? (
			<Message
				home
				retry={gone ? undefined : reload}
				title={gone ? text.gone : errorText(copy, error)}
			/>
		) : null;
	}
	return (
		<div className="flex flex-col gap-5">
			<h1 className="font-semibold text-2xl text-fg-strong">{data.title}</h1>
			<div className="overflow-hidden rounded-lg border border-line-subtle">
				<ThemeSheet title={data.title} url={data.sheetUrl} />
			</div>
			{data.mine ? (
				<Link
					className={buttonVariants({ className: "self-start" })}
					to={`/works/${data.mine}`}
				>
					{text.openMine}
				</Link>
			) : (
				<>
					<p className="text-fg-muted text-sm">{text.addLead}</p>
					<Button
						className="self-start"
						onClick={add}
						status={busy ? "loading" : "idle"}
					>
						{text.add}
					</Button>
				</>
			)}
		</div>
	);
}
