// スライドとテーマの共有。

import { useDone } from "app-kit";
import { ArrowUpRight, Check, Copy } from "lucide-react";
import { useState } from "react";
import {
	buttonVariants,
	InteractiveList,
	InteractiveListItem,
	ListItemButton,
	ListItemText,
	toast,
} from "takibi-design-system";
import type { WorkProps } from "~/components/work-parts";
import { call, errorText } from "~/lib/api";
import { useCopy } from "~/lib/locale";
import type { TalkInfo } from "../../stage/runtime/app";

/** info は、動いているスライドが知らせてきた題など。動くまでは共有できない */
export function useSharing({ work, reload }: WorkProps, info: TalkInfo | null) {
	const copy = useCopy();
	const [busy, setBusy] = useState(false);

	async function setShared(on: boolean) {
		if (!info && on) return;
		const path = `/api/works/${work.id}/share`;
		setBusy(true);
		try {
			if (on) {
				await call("POST", path, {
					title: info?.title,
					description: info?.description,
					date: info?.date,
				});
			} else await call("DELETE", path);
			await reload();
		} catch (err) {
			toast.add({ title: errorText(copy, err), type: "danger" });
		} finally {
			setBusy(false);
		}
	}

	return { busy, setShared };
}

/** 共有した URL。行を押すとコピーする */
export function SharedLink({ url, ready }: { url: string; ready: boolean }) {
	const { talk: text, common, errors } = useCopy();
	const [copied, markCopied] = useDone();
	const copy = async () => {
		try {
			await navigator.clipboard.writeText(url);
			markCopied();
		} catch {
			// 手で写せるように、URL を出す
			toast.add({ title: errors.copyFailed, description: url, type: "danger" });
		}
	};
	return (
		<div className="flex flex-col gap-2">
			<div className="flex items-center gap-2">
				<InteractiveList className="min-w-0 flex-1">
					<InteractiveListItem>
						<ListItemButton aria-label={common.copyLink} onClick={copy}>
							<ListItemText>
								<span className="block truncate">
									{url.replace(/^https?:\/\//, "")}
								</span>
							</ListItemText>
							{copied ? (
								<Check
									aria-hidden
									className="ml-auto size-4 shrink-0 text-success"
								/>
							) : (
								<Copy
									aria-hidden
									className="ml-auto size-4 shrink-0 text-fg-muted"
								/>
							)}
						</ListItemButton>
					</InteractiveListItem>
				</InteractiveList>
				<a
					aria-label={text.open}
					className={buttonVariants({ variant: "ghost", size: "icon" })}
					href={url}
					rel="noreferrer"
					target="_blank"
				>
					<ArrowUpRight aria-hidden />
				</a>
			</div>
			<span className="sr-only" role="status">
				{copied && common.copied}
			</span>
			{!ready && <p className="text-fg-muted text-sm">{text.preparing}</p>}
		</div>
	);
}
