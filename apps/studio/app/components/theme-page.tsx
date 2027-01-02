// テーマ。見本のスライドに当てて見せる。中身は、つないだ AI が書く。

import {
	Ellipsis,
	Link2Off,
	Lock,
	LockOpen,
	RefreshCw,
	Share2,
} from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router";
import {
	Button,
	buttonVariants,
	Menu,
	MenuContent,
	MenuItem,
	MenuTrigger,
	toast,
} from "takibi-design-system";
import { SharedLink, useSharing } from "~/components/share";
import { TalkPreview, useTalkPreview } from "~/components/talk-preview";
import {
	RemoveDialog,
	RemoveItem,
	TitleField,
	type WorkProps,
} from "~/components/work-parts";
import { call, errorText, THEMES } from "~/lib/api";
import { useCopy } from "~/lib/locale";
import { useViewing } from "~/lib/viewing";

export function ThemePage({ work, reload }: WorkProps) {
	const copy = useCopy();
	const { talk: text, themes, article } = copy;
	const talk = work.talk as NonNullable<typeof work.talk>;
	const theme = work.theme as NonNullable<typeof work.theme>;
	const { shared } = talk;
	const navigate = useNavigate();
	const preview = useTalkPreview(talk, work.updatedAt);
	const { busy, setShared } = useSharing({ work, reload }, preview.info);
	useViewing(work.id, preview.state);
	const [removing, setRemoving] = useState(false);
	const [updating, setUpdating] = useState(false);

	async function run(action: () => Promise<unknown>) {
		try {
			await action();
			await reload();
		} catch (err) {
			toast.add({ title: errorText(copy, err), type: "danger" });
		}
	}
	async function update() {
		setUpdating(true);
		await run(async () => {
			const { id } = await call<{ id: string }>(
				"POST",
				`${THEMES}/${theme.sourceId}`,
			);
			// 開いている間に AI が手を入れていると、新しい中身は別のテーマになる
			if (id !== work.id) await navigate(`/works/${id}`);
		});
		setUpdating(false);
	}
	const allowSharing = (allowed: boolean) =>
		run(() => call("PUT", `/api/works/${work.id}/sharing`, { allowed }));

	// 人からもらったテーマは、もとのリンクを渡してもらう
	const canShare = theme.sharingAllowed && !theme.sourceId;
	return (
		<article className="flex flex-col gap-5">
			<TitleField reload={reload} work={work} />
			<TalkPreview preview={preview} title={work.title} />
			<div className="flex flex-wrap items-center gap-2">
				{theme.outdated && (
					<Button
						onClick={update}
						status={updating ? "loading" : "idle"}
						variant="secondary"
					>
						<RefreshCw aria-hidden />
						{themes.update}
					</Button>
				)}
				<div className="ml-auto flex items-center gap-2">
					{canShare && !shared && (
						<Button
							disabled={!preview.info}
							onClick={() => setShared(true)}
							status={busy ? "loading" : "idle"}
						>
							<Share2 aria-hidden />
							{text.share}
						</Button>
					)}
					<Menu>
						<MenuTrigger
							aria-label={article.more}
							className={buttonVariants({ variant: "ghost", size: "icon" })}
						>
							<Ellipsis aria-hidden />
						</MenuTrigger>
						<MenuContent align="end">
							{shared && (
								<MenuItem onClick={() => setShared(false)}>
									<Link2Off aria-hidden />
									{text.stopSharing}
								</MenuItem>
							)}
							{!theme.sourceId && !shared && (
								<MenuItem onClick={() => allowSharing(!theme.sharingAllowed)}>
									{theme.sharingAllowed ? (
										<Lock aria-hidden />
									) : (
										<LockOpen aria-hidden />
									)}
									{theme.sharingAllowed
										? themes.forbidSharing
										: themes.allowSharing}
								</MenuItem>
							)}
							<RemoveItem onClick={() => setRemoving(true)} />
						</MenuContent>
					</Menu>
				</div>
			</div>
			{shared && <SharedLink ready url={shared.url} />}
			<RemoveDialog
				onClose={() => setRemoving(false)}
				open={removing}
				work={work}
			/>
		</article>
	);
}
