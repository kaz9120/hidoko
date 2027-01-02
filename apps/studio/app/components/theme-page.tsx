// テーマ。見本のスライドに当てて見せる。中身は、つないだ AI が書く。

import { Ellipsis, Lock, LockOpen, RefreshCw } from "lucide-react";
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
import { DeckView } from "~/components/deck";
import { useShell } from "~/components/search";
import { ShareButton } from "~/components/share";
import { WorkBar } from "~/components/work-bar";
import {
	RemoveDialog,
	RemoveItem,
	TitleField,
	type WorkProps,
} from "~/components/work-parts";
import { call, errorText, THEMES } from "~/lib/api";
import { useDeck } from "~/lib/deck";
import { useCopy } from "~/lib/locale";
import { useViewing } from "~/lib/viewing";

export function ThemePage({ work, reload }: WorkProps) {
	const copy = useCopy();
	const { themes, article } = copy;
	const talk = work.talk as NonNullable<typeof work.talk>;
	const theme = work.theme as NonNullable<typeof work.theme>;
	const { shared } = talk;
	const navigate = useNavigate();
	const { openSearch } = useShell();
	const deck = useDeck({
		talk,
		version: work.updatedAt,
		active: true,
		onShortcut: (shortcut) => {
			if (shortcut === "search") openSearch();
		},
	});
	useViewing(work.id, deck.state);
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
		<>
			<WorkBar
				back={{ to: "/themes", label: themes.page }}
				title={<TitleField compact reload={reload} work={work} />}
			>
				<Menu>
					<MenuTrigger
						aria-label={article.more}
						className={buttonVariants({ variant: "ghost", size: "icon" })}
					>
						<Ellipsis aria-hidden />
					</MenuTrigger>
					<MenuContent align="end">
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
				{canShare && (
					<ShareButton info={deck.info} reload={reload} work={work} />
				)}
			</WorkBar>
			<main>
				<DeckView deck={deck} title={work.title} view="slide" />
			</main>
			<RemoveDialog
				onClose={() => setRemoving(false)}
				open={removing}
				work={work}
			/>
		</>
	);
}
