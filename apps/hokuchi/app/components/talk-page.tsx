import {
	Ellipsis,
	ImagePlus,
	Link2,
	MonitorPlay,
	Play,
	Presentation,
} from "lucide-react";
import { type FormEvent, useEffect, useRef, useState } from "react";
import {
	Button,
	buttonVariants,
	Dialog,
	DialogContent,
	DialogFooter,
	DialogHeader,
	DialogTitle,
	Field,
	FieldError,
	FieldLabel,
	Input,
	Link,
	Menu,
	MenuContent,
	MenuItem,
	MenuTrigger,
	Radio,
	RadioGroup,
	toast,
} from "takibi-design-system";
import {
	Confirm,
	pickImages,
	RemoveDialog,
	RemoveItem,
	TitleField,
	useAddImages,
	type WorkProps,
} from "~/components/work-parts";
import { ApiError, call, errorText } from "~/lib/api";
import { copyText } from "~/lib/clipboard";
import { useCopy } from "~/lib/locale";
import type { TalkInfo } from "../../stage/runtime/app";

export function TalkPage({ work, reload }: WorkProps) {
	const copy = useCopy();
	const { talk: text, article, common } = copy;
	const talk = work.talk as NonNullable<typeof work.talk>;
	const { published } = talk;
	const [frame, info] = useTalkInfo();
	const [dialog, setDialog] = useState<"publish" | "remove" | null>(null);
	const addImages = useAddImages({ work, reload });

	// 画像と PDF を作っている間は、できるまで見に行く
	const preparing = published !== null && !published.ready;
	useEffect(() => {
		if (!preparing) return;
		const timer = setInterval(reload, 10_000);
		return () => clearInterval(timer);
	}, [preparing, reload]);

	return (
		<article className="flex flex-col gap-5">
			<TitleField reload={reload} work={work} />
			<iframe
				// AI が書き換えたら、開き直して見せる
				key={work.updatedAt}
				allow="fullscreen"
				className="aspect-video w-full rounded-lg border border-line-subtle bg-surface-sunken"
				ref={frame}
				src={talk.previewUrl}
				title={work.title}
			/>
			<div className="flex flex-wrap items-center gap-2">
				<a
					className={buttonVariants({ variant: "secondary" })}
					href={talk.previewUrl}
					rel="noreferrer"
					target="_blank"
				>
					<Play aria-hidden />
					{text.play}
				</a>
				<div className="ml-auto flex items-center gap-2">
					<Button
						disabled={!info}
						onClick={() => setDialog("publish")}
						variant={published && !published.outdated ? "secondary" : "primary"}
					>
						<MonitorPlay aria-hidden />
						{published
							? published.outdated
								? text.update
								: text.published
							: text.publish}
					</Button>
					<Menu>
						<MenuTrigger
							aria-label={article.more}
							className={buttonVariants({ variant: "ghost", size: "icon" })}
						>
							<Ellipsis aria-hidden />
						</MenuTrigger>
						<MenuContent align="end">
							<MenuItem
								onClick={() =>
									window.open(`${talk.previewUrl}?presenter`, "_blank")
								}
							>
								<Presentation aria-hidden />
								{text.presenter}
							</MenuItem>
							<MenuItem onClick={() => pickImages(addImages)}>
								<ImagePlus aria-hidden />
								{article.addImage}
							</MenuItem>
							<RemoveItem onClick={() => setDialog("remove")} />
						</MenuContent>
					</Menu>
				</div>
			</div>
			{published && (
				<div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
					<Link external href={published.url} className="break-all">
						{published.url.replace(/^https?:\/\//, "")}
					</Link>
					<Button
						aria-label={common.copyLink}
						onClick={() => copyText(copy, published.url)}
						size="icon-sm"
						variant="ghost"
					>
						<Link2 aria-hidden />
					</Button>
					{preparing && <span className="text-fg-muted">{text.preparing}</span>}
				</div>
			)}
			{info && (
				<PublishDialog
					info={info}
					onClose={() => setDialog(null)}
					open={dialog === "publish"}
					reload={reload}
					work={work}
				/>
			)}
			<RemoveDialog
				onClose={() => setDialog(null)}
				open={dialog === "remove"}
				work={work}
			/>
		</article>
	);
}

/** 動いているスライドが知らせてくる、題や日付。動いていない間は null */
function useTalkInfo() {
	const frame = useRef<HTMLIFrameElement>(null);
	const [info, setInfo] = useState<TalkInfo | null>(null);
	useEffect(() => {
		const onMessage = (e: MessageEvent) => {
			if (
				e.source === frame.current?.contentWindow &&
				e.data?.type === "stage:talk"
			) {
				setInfo(e.data.talk);
			}
		};
		window.addEventListener("message", onMessage);
		return () => window.removeEventListener("message", onMessage);
	}, []);
	return [frame, info] as const;
}

interface PublishDialogProps extends WorkProps {
	info: TalkInfo;
	open: boolean;
	onClose: () => void;
}

function PublishDialog({
	work,
	info,
	reload,
	open,
	onClose,
}: PublishDialogProps) {
	const copy = useCopy();
	const { talk: text, common } = copy;
	const published = work.talk?.published ?? null;
	const [listed, setListed] = useState(published?.listed ?? false);
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [stopping, setStopping] = useState(false);
	const path = `/api/works/${work.id}/publish`;

	async function submit(e: FormEvent<HTMLFormElement>) {
		e.preventDefault();
		const slug = String(new FormData(e.currentTarget).get("slug") ?? "");
		setBusy(true);
		setError(null);
		try {
			await call("POST", path, {
				listed,
				slug,
				title: info.title,
				description: info.description,
				date: info.date,
				event: info.event,
			});
			await reload();
			onClose();
		} catch (err) {
			if (err instanceof ApiError && err.detail === "slug") {
				setError(err.status === 409 ? text.addressTaken : text.addressInvalid);
			} else {
				toast.add({ title: errorText(copy, err), type: "danger" });
			}
		} finally {
			setBusy(false);
		}
	}
	return (
		<>
			<Dialog onOpenChange={onClose} open={open}>
				<DialogContent showClose={false}>
					<form className="flex flex-col gap-5" onSubmit={submit}>
						<DialogHeader>
							<DialogTitle>{text.publish}</DialogTitle>
						</DialogHeader>
						<RadioGroup
							aria-label={text.audience}
							onValueChange={(value) => setListed(value === "everyone")}
							value={listed ? "everyone" : "link"}
						>
							{/* biome-ignore lint/a11y/noLabelWithoutControl: Radio が入力欄を描く */}
							<label className="flex items-center gap-2.5">
								<Radio value="link" />
								{text.link}
							</label>
							{/* biome-ignore lint/a11y/noLabelWithoutControl: Radio が入力欄を描く */}
							<label className="flex items-center gap-2.5">
								<Radio value="everyone" />
								{text.everyone}
							</label>
						</RadioGroup>
						{listed && (
							<Field invalid={error !== null}>
								<FieldLabel>{text.address}</FieldLabel>
								<Input
									autoCapitalize="none"
									defaultValue={
										published?.listed
											? published.slug
											: (info.slug ?? info.date ?? "")
									}
									name="slug"
									required
								/>
								<FieldError match={error !== null}>{error}</FieldError>
							</Field>
						)}
						<DialogFooter>
							{published && (
								<Button
									className="text-danger sm:mr-auto"
									onClick={() => {
										onClose();
										setStopping(true);
									}}
									variant="ghost"
								>
									{text.stop}
								</Button>
							)}
							<Button onClick={onClose} variant="secondary">
								{common.cancel}
							</Button>
							<Button status={busy ? "loading" : "idle"} type="submit">
								{published ? text.update : text.publish}
							</Button>
						</DialogFooter>
					</form>
				</DialogContent>
			</Dialog>
			<Confirm
				action={text.stop}
				lead={text.stopLead}
				onClose={() => setStopping(false)}
				open={stopping}
				run={async () => {
					await call("DELETE", path);
					await reload();
				}}
				title={text.stopTitle}
			/>
		</>
	);
}
